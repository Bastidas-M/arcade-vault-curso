# SPEC 06 — Catálogo de juegos en Supabase

> **Estado:** implementado
> **Depende de:** SPEC 05 (supabase-leaderboard)
> **Fecha:** 2026-12-13
> **Objetivo:** Mover el catálogo de juegos de `lib/data.ts` a una tabla `games` en Supabase, eliminando los datos hardcodeados y haciendo que Library, GameDetail y Home lean de la base de datos.

---

## Alcance

**Incluido:**

- SQL para crear la tabla `games` con los mismos campos que `lib/data.ts` más políticas RLS (SELECT público, escritura solo desde el dashboard)
- SQL INSERT con los 8 juegos actuales como seed inicial
- Nueva función de acceso `lib/games.ts`: `fetchGames()` y `fetchGame(id: string)`
- Modificar `components/Library.tsx`: leer juegos desde Supabase con estado de carga y error
- Modificar `components/GameDetail.tsx`: leer juego único desde Supabase con estado de carga y error
- Modificar `components/Home.tsx`: mini-rail lee los primeros 6 juegos desde Supabase
- Eliminar la exportación `GAMES` de `lib/data.ts` (y el archivo completo si `seededScores` ya fue eliminado por SPEC 05)
- El campo `CATS` (`lib/data.ts`) se mueve inline a `Library.tsx` si no lo usa ningún otro componente

**Fuera de alcance (para specs futuros):**

- Panel de administración en la app para agregar/editar juegos
- Paginación del catálogo
- Búsqueda de juegos por texto libre
- Imágenes de portada en Supabase Storage (el campo `cover` sigue siendo una clase CSS)

---

## Modelo de datos

Tabla `games` en Supabase:

```sql
CREATE TABLE games (
  id      text PRIMARY KEY,
  title   text NOT NULL,
  short   text NOT NULL,
  long    text NOT NULL,
  cat     text NOT NULL,
  cover   text NOT NULL,
  color   text NOT NULL,
  best    integer NOT NULL DEFAULT 0,
  plays   text NOT NULL DEFAULT '0'
);

ALTER TABLE games ENABLE ROW LEVEL SECURITY;

CREATE POLICY "public_select" ON games
  FOR SELECT USING (true);
```

Seed con los 8 juegos actuales:

```sql
INSERT INTO games (id, title, short, long, cat, cover, color, best, plays) VALUES
  ('bloque-buster', 'BLOQUE BUSTER', 'Rebota la pelota y destruye muros de neón.',
   'Pilota una nave-paleta y rebota un núcleo de plasma para pulverizar muros de bloques cromáticos. Cada nivel reorganiza la grilla en patrones imposibles. ¿Hasta dónde llegará tu racha?',
   'ARCADE', 'cover-bricks', 'cyan', 28450, '12.4K'),
  ('caida', 'CAÍDA', 'Encaja las piezas antes de que el techo te aplaste.',
   'Piezas geométricas descienden desde la oscuridad. Rótalas, encástralas y limpia líneas para sobrevivir. La velocidad aumenta sin piedad cada 10 líneas.',
   'PUZZLE', 'cover-tetro', 'magenta', 184220, '31.8K'),
  ('serpentina', 'SERPENTINA', 'Crece sin morder tu propia cola.',
   'Una serpiente de luz recorre la grilla buscando núcleos magenta. Cada bocado la alarga y la hace más veloz. Un movimiento en falso y se devora a sí misma.',
   'ARCADE', 'cover-snake', 'green', 7820, '9.1K'),
  ('gloton', 'GLOTÓN', 'Devora puntos y escapa de los fantasmas.',
   'Un círculo glotón patrulla un laberinto coleccionando puntos luminosos. Cuatro espectros lo persiguen, pero cada cierto tiempo aparece una píldora que invierte los papeles.',
   'ARCADE', 'cover-glot', 'yellow', 96400, '27.2K'),
  ('invasores', 'INVASORES', 'Defiende el planeta de filas alienígenas.',
   'Olas de pixeles hostiles descienden formación tras formación. Mueve tu cañón en horizontal y abre fuego con precisión, antes de que toquen la superficie.',
   'SHOOTER', 'cover-invaders', 'green', 54190, '18.0K'),
  ('rocas', 'ROCAS', 'Pulveriza asteroides en gravedad cero.',
   'Tu nave triangular flota en vacío absoluto. Dispara y rota para dividir rocas en fragmentos cada vez más pequeños. Cuidado con los OVNIs en el horizonte.',
   'SHOOTER', 'cover-rocas', 'yellow', 41200, '15.6K'),
  ('ranaria', 'RANARIA', 'Cruza la autopista de pixeles.',
   'Salta entre carriles de coches a toda velocidad y troncos a la deriva en el río. Llega a los nenúfares antes de que se acabe el tiempo.',
   'ARCADE', 'cover-rana', 'green', 18900, '6.4K'),
  ('duelo-pixel', 'DUELO PIXEL', 'Dos paletas. Una pelota. Reflejos máximos.',
   'El duelo más puro: dos paletas verticales se enfrentan por rebotar una pelota luminosa. Modo solitario contra la CPU o partida local a dos jugadores.',
   'VERSUS', 'cover-duelo', 'cyan', 24, '4.2K');
```

Interfaz TypeScript en `lib/games.ts`:

```typescript
export interface GameRow {
  id: string;
  title: string;
  short: string;
  long: string;
  cat: string;
  cover: string;
  color: string;
  best: number;
  plays: string;
}
```

---

## Plan de implementación

1. **Crear la tabla `games` en Supabase**
   - Ejecutar el SQL del modelo de datos (CREATE TABLE + RLS + seed INSERT) en el dashboard.
   - Paso manual; prerequisito antes de cualquier cambio en el código.

2. **Crear `lib/games.ts`**
   - Importar el cliente de `lib/supabase.ts`.
   - Exportar `GameRow` (la interfaz).
   - Exportar `fetchGames(): Promise<GameRow[]>` — `SELECT * FROM games ORDER BY title`.
   - Exportar `fetchGame(id: string): Promise<GameRow | null>` — `SELECT * FROM games WHERE id = $1 LIMIT 1`.
   - En caso de error de red, ambas funciones devuelven `[]` / `null` y logean en consola.

3. **Modificar `components/Library.tsx`**
   - Añadir `useState<GameRow[]>([])` y `useState(true)` para loading.
   - `useEffect` que llama a `fetchGames()` al montar; actualiza estado.
   - Mientras carga: mostrar grid de skeleton cards (mismo número que el total actual).
   - Mover la constante `CATS` inline en el componente (eliminar import de `lib/data`).
   - El filtro por categoría sigue igual pero sobre los datos de Supabase.

4. **Modificar `components/GameDetail.tsx`**
   - Recibe `id: string` vía props (ya lo hace).
   - Añadir `useState<GameRow | null>(null)` y `useState(true)` para loading.
   - `useEffect` que llama a `fetchGame(id)` al montar.
   - Mientras carga: mostrar skeleton de la cabecera del detalle.
   - Si `game === null` tras cargar: mostrar mensaje "JUEGO NO ENCONTRADO" y botón volver.

5. **Modificar `components/Home.tsx`**
   - El mini-rail actualmente hace `GAMES.slice(0, 6)`.
   - Añadir `useState<GameRow[]>([])` y `useEffect` que llama a `fetchGames()` al montar, luego slicear los primeros 6.
   - Mientras carga: mostrar 6 skeleton cards en el mini-rail.

6. **Limpiar `lib/data.ts`**
   - Eliminar la exportación `GAMES` y la importación de `Game`.
   - Si `seededScores` también fue eliminado por SPEC 05, eliminar el archivo completo.
   - Si `seededScores` aún existe (SPEC 05 no fue implementado), solo eliminar `GAMES` y el tipo `Game` de la importación.

---

## Criterios de aceptación

- [ ] La tabla `games` existe en Supabase con los 8 juegos del seed
- [ ] RLS activo: SELECT funciona sin auth; INSERT/UPDATE/DELETE bloqueados desde el cliente
- [ ] `lib/games.ts` existe y exporta `fetchGames`, `fetchGame` y `GameRow`
- [ ] La Biblioteca muestra los juegos cargados desde Supabase (no desde data.ts)
- [ ] El filtro por categoría en la Biblioteca sigue funcionando con datos de Supabase
- [ ] Mientras cargan los juegos, se muestran skeleton cards (no pantalla en blanco)
- [ ] La pantalla de Detalle muestra los datos del juego desde Supabase
- [ ] Si se navega a un id inexistente, GameDetail muestra "JUEGO NO ENCONTRADO"
- [ ] El mini-rail del Home muestra los primeros 6 juegos desde Supabase
- [ ] `lib/data.ts` ya no exporta `GAMES`; ningún componente lo importa
- [ ] `npm run lint` pasa sin errores nuevos
- [ ] `npm run build` completa sin errores de TypeScript

---

## Decisiones tomadas y descartadas

| Decisión | Elegida | Descartada | Motivo |
|---|---|---|---|
| Reemplazo vs fallback | Reemplazo completo | data.ts como fallback | Una sola fuente de verdad; fallback mantiene dos versiones desincronizadas |
| Escritura del catálogo | Solo desde el dashboard de Supabase | Panel de admin en la app | Panel de admin es un spec completo por sí solo |
| Esquema | Idéntico a data.ts | Enriquecer con campos nuevos | Migración limpia sin romper componentes; los campos extra van en otro spec |
| Seed inicial | Incluido en el spec como SQL | Manual por el usuario | Garantiza que la app funciona desde el primer deploy |
| `id` del juego | text PRIMARY KEY (slug) | uuid | Los ids son slugs usados en toda la app; cambiarlos requeriría migrar más código |
| Funciones de acceso | Módulo separado `lib/games.ts` | Inline en cada componente | Evita duplicar la lógica de fetch y el manejo de errores |

---

## Riesgos identificados

| Riesgo | Mitigación |
|---|---|
| `fetchGames` falla en producción (red, Supabase caído) | La función devuelve `[]`; la UI muestra skeleton indefinido — considerar un mensaje de error explícito en un spec futuro |
| `Home.tsx` y `Library.tsx` disparan dos requests independientes a la misma tabla | Aceptable para MVP; en el futuro se puede cachear con SWR o React Query |
| Eliminar `GAMES` de data.ts rompe imports en componentes no listados | Verificar con `grep -r "from '@/lib/data'" .` antes de eliminar |
