# SPEC 05 — Leaderboard global con Supabase

> **Estado:** implemetado
> **Depende de:** SPEC 01 (mvp-visual)
> **Fecha:** 2026-12-13
> **Objetivo:** Reemplazar el sistema de puntajes en `localStorage` por una tabla `scores` en Supabase, mostrando un top 10 real por juego en el Salón de la Fama.

---

## Alcance

**Incluido:**

- Instalar `@supabase/supabase-js` y crear `lib/supabase.ts` con el cliente
- Variables de entorno `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` en `.env.local`
- SQL para crear la tabla `scores` en Supabase con RLS público (INSERT y SELECT abiertos)
- Modificar `components/GamePlayer.tsx`: `handleSave` hace `INSERT` en Supabase en lugar de escribir en `localStorage`
- Modificar `components/HallOfFame.tsx`: leer top 10 por juego desde Supabase en lugar de usar `seededScores` hardcodeado; añadir selector de juego funcional
- Los scores anteriores en `localStorage` se descartan (no se migran)
- Invitados pueden guardar score con el nombre que escriben (igual que el comportamiento actual)

**Fuera de alcance (para specs futuros):**

- Autenticación real (el sistema de auth actual sigue siendo visual)
- Rate limiting o validación de scores en servidor
- Paginación del leaderboard (más allá del top 10)
- Scores históricos del usuario logueado
- Eliminar o moderar scores

---

## Modelo de datos

Tabla `scores` en Supabase (SQL a ejecutar en el dashboard):

```sql
CREATE TABLE scores (
  id         uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id    text        NOT NULL,
  player_name text       NOT NULL,
  score      integer     NOT NULL CHECK (score >= 0),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE scores ENABLE ROW LEVEL SECURITY;

CREATE POLICY "public_select" ON scores
  FOR SELECT USING (true);

CREATE POLICY "public_insert" ON scores
  FOR INSERT WITH CHECK (true);
```

Interfaz TypeScript en `lib/supabase.ts`:

```typescript
export interface ScoreRow {
  id: string;
  game_id: string;
  player_name: string;
  score: number;
  created_at: string;
}
```

---

## Plan de implementación

1. **Instalar `@supabase/supabase-js`**
   ```bash
   npm install @supabase/supabase-js
   ```

2. **Agregar variables de entorno en `.env.local`**
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
   ```
   Verificar que `.gitignore` ya excluye `.env.local`.

3. **Crear `lib/supabase.ts`**
   - Instanciar y exportar el cliente con `createClient(url, key)`.
   - Exportar la interfaz `ScoreRow`.

4. **Crear la tabla `scores` en Supabase**
   - Ejecutar el SQL del modelo de datos en el SQL Editor del dashboard de Supabase.
   - Este paso es manual; documentarlo en el spec como prerequisito.

5. **Modificar `components/GamePlayer.tsx`**
   - En `handleSave`: reemplazar el bloque `localStorage` por `supabase.from('scores').insert({ game_id: id, player_name: name, score })`.
   - Si el INSERT falla, mostrar el mismo estado de error silencioso que hoy (no bloquear al usuario).
   - Eliminar la dependencia de `localStorage` en este componente.

6. **Modificar `components/HallOfFame.tsx`**
   - Añadir estado `rows: ScoreRow[]` y `loading: boolean`.
   - Al cambiar `tab` (selector de juego), hacer `supabase.from('scores').select('*').eq('game_id', tab).order('score', { ascending: false }).limit(10)`.
   - Mientras carga: mostrar skeleton de 10 filas con clase existente `pixel` y texto `———`.
   - Si no hay scores: mostrar mensaje "SIN REGISTROS AÚN — ¡SÉ EL PRIMERO!".
   - Eliminar la dependencia de `seededScores` de `lib/data`.

---

## Criterios de aceptación

- [ ] `npm install @supabase/supabase-js` completa sin errores y aparece en `package.json`
- [ ] `lib/supabase.ts` existe y exporta el cliente y `ScoreRow`
- [ ] La tabla `scores` existe en Supabase con las columnas `id`, `game_id`, `player_name`, `score`, `created_at`
- [ ] RLS activo: SELECT e INSERT funcionan sin autenticación; UPDATE y DELETE están bloqueados
- [ ] Al terminar una partida y pulsar "GUARDAR PUNTUACIÓN", el registro aparece en la tabla `scores` de Supabase
- [ ] Invitados pueden guardar score con el nombre que escriben
- [ ] El Salón de la Fama muestra el top 10 real de Supabase para el juego seleccionado
- [ ] Cambiar de tab en el Salón de la Fama carga el top 10 del juego correspondiente
- [ ] Mientras carga, se muestran filas skeleton (no pantalla en blanco)
- [ ] Si no hay scores para un juego, se muestra el mensaje "SIN REGISTROS AÚN — ¡SÉ EL PRIMERO!"
- [ ] `npm run lint` pasa sin errores nuevos
- [ ] `npm run build` completa sin errores de TypeScript

---

## Decisiones tomadas y descartadas

| Decisión | Elegida | Descartada | Motivo |
|---|---|---|---|
| Scores existentes | Descartar localStorage | Migrar al primer uso | Complejidad innecesaria; los datos eran ficticios de todas formas |
| Auth requerida para guardar | No (invitados también) | Solo usuarios autenticados | Mantener comportamiento actual; auth va en otro spec |
| RLS | INSERT + SELECT públicos | Sin RLS | Mínima seguridad sin romper la experiencia de invitados |
| Top N por juego | 10 | 5 / 25 | Estándar arcade clásico |
| Lectura en HallOfFame | Query en cada cambio de tab | Cache en memoria | Simple; los datos cambian con cada partida |
| Proyecto Supabase | Ya existente | Crear desde cero en el spec | El usuario ya tiene las credenciales |

---

## Riesgos identificados

| Riesgo | Mitigación |
|---|---|
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` expuesta en el bundle del cliente | Es la clave anon de Supabase, diseñada para ser pública; RLS controla lo que se puede hacer con ella |
| Latencia en el Salón de la Fama (red lenta) | Skeleton visible durante la carga; no bloquea la UI |
| Spam de scores falsos (INSERT abierto) | Aceptable para MVP; rate limiting va en un spec futuro si es necesario |
