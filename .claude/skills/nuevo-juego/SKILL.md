---
name: nuevo-juego
description: Diseña e implementa un nuevo juego para Arcade Vault. Sin argumento o con una descripción: guía el diseño del spec. Con "impl NN-slug": implementa el spec aprobado.
disable-model-invocation: true
argument-hint: '<descripción del juego> | impl <NN-slug>'
allowed-tools: Read, Glob, Grep, Edit, Write, AskUserQuestion, Bash(git status:*), Bash(git branch:*), Bash(git checkout:*), Bash(git log:*), Bash(git diff:*), Bash(ls:*), Bash(cat:*), Bash(date:*)
---

# /nuevo-juego — Diseñador e implementador de juegos para Arcade Vault

## Contexto de sesión

Fecha de hoy (usar exactamente esta en el header del spec, nunca inventarla):
!`date +%F`

Specs existentes:
!`ls specs/ 2>/dev/null || echo "La carpeta specs/ no existe aún"`

Estado del repositorio:
!`git status --short`

Rama actual:
!`git branch --show-current`

Configuración de rama:
!`cat specs/.spec-config.yml 2>/dev/null || echo "AutoCreateBranch: true (default, sin archivo de config)"`

---

## Referencia de integración (lee esto antes de empezar)

Todo juego nuevo en Arcade Vault requiere tres piezas:

### 1. Componente del juego — `components/games/{NombreJuego}Game.tsx`

El componente debe recibir exactamente estos callbacks:

```ts
interface GameProps {
  paused: boolean;
  onScoreChange: (n: number) => void;
  onLivesChange: (n: number) => void;
  onLevelChange: (n: number) => void;
  onGameOver: () => void;  // GamePlayer setea over=true; el componente no recibe el score
}
```

Referencia de implementación: `components/games/RocasGame.tsx` (juego Canvas con `useRef` para el estado, `requestAnimationFrame` para el loop, y `useEffect` para montar/desmontar).

### 2. Registro en GamePlayer — `components/GamePlayer.tsx`

Dos cambios en este archivo:

```tsx
// a) Añadir import dinámico junto a los existentes (SSR deshabilitado):
const {NombreJuego}Game = dynamic(() => import('./games/{NombreJuego}Game'), { ssr: false });

// b) Añadir constante de detección y nodo JSX junto al bloque de RocasGame:
const is{NombreJuego} = id === '{slug}';
// En el JSX, donde se renderiza el juego:
{is{NombreJuego} ? <{NombreJuego}Game onScoreChange={...} onLivesChange={...} onLevelChange={...} onGameOver={...} /> : ...}
```

### 3. Fila en Supabase — tabla `games`

> El campo `cover` es el nombre de una clase CSS definida en `app/globals.css` (p.ej. `cover-rocas`), **no** una ruta de imagen. Ver paso 4.

```sql
INSERT INTO games (id, title, short, long, cat, cover, color, best, plays)
VALUES (
  '{slug}',          -- id kebab-case único
  '{Título}',
  '{Descripción corta (< 60 chars)}',
  '{Descripción larga}',
  '{ARCADE|PUZZLE|SHOOTER|VERSUS}',
  'cover-{slug}',    -- nombre de clase CSS definida en app/globals.css (NO ruta de imagen)
  '{#HEXCOLOR}',
  0,                 -- best score inicial
  '0 partidas'
);
```

### 4. Clase de portada — `app/globals.css`

Añadir una clase `.cover-{slug}` junto a las existentes (busca el bloque `.cover-bg`, ~línea 417):

```css
.cover-{slug} { background: /* gradiente representativo del juego */; }
.cover-{slug}::after {
  content: '';
  position: absolute; inset: 0;
  /* formas decorativas opcionales — ver cover-rocas o cover-bricks como referencia */
}
```

---

## Modos de operación

El argumento recibido es: `$ARGUMENTS`

- Si `$ARGUMENTS` empieza por `impl ` → ir a **[Modo B: Implementación]**
- En cualquier otro caso → ir a **[Modo A: Diseño del spec]**

---

## Modo A: Diseño del spec

Sigue estas cuatro fases en orden. **Nunca saltes la Fase 2.**

### Fase 1 — Entender el contexto

1. Lee `CLAUDE.md` para entender el proyecto.
2. Mira la lista de specs en el contexto de sesión. Lee los dos más recientes para adoptar las convenciones del proyecto (idioma, estados, encabezados).
3. Si `$ARGUMENTS` es vacío o solo una descripción corta, trátalo como la descripción inicial del juego y continúa a la Fase 2.

### Fase 2 — Clarificar mediante preguntas

Esta es la fase más importante. Pregunta en bloques de 3 a 5 preguntas antes de escribir nada.

**Categorías obligatorias para un juego:**

- **Mecánica:** ¿Cuál es el loop de juego central? ¿Qué hace el jugador cada segundo?
- **Controles:** ¿Teclado (qué teclas), ratón, touch, o combinación?
- **Puntuación:** ¿Cómo se ganan puntos? ¿Hay multiplicadores, bonificaciones?
- **Vidas / condición de game-over:** ¿Cuántas vidas? ¿Qué causa perder una? ¿Puede ser un juego de tiempo?
- **Niveles / progresión:** ¿Hay niveles? ¿Cómo aumenta la dificultad?
- **Visual:** ¿Canvas 2D (como Rocas), DOM/CSS, o SVG? ¿Qué estética: pixel art, minimalista, neon?
- **Categoría:** ¿ARCADE, PUZZLE, SHOOTER o VERSUS?
- **Alcance vs. specs futuros:** ¿Qué queda fuera de esta primera versión?

Usa `AskUserQuestion` para los bloques de preguntas cuando estén disponibles. Marca tu recomendación en cada opción.

Detén las preguntas cuando puedas responder sin asumir nada:
1. ¿Qué archivos aparecen o cambian?
2. ¿Cuál es el primer paso ejecutable y cuál el último?
3. ¿Cómo verifico que el juego está terminado?

### Fase 3 — Escribir el spec

Cuando la Fase 2 esté completa, escribe el spec completo de una vez (no sección por sección, salvo que falte información). Sigue esta estructura:

```markdown
# SPEC NN — Juego: {Título}

> **Estado:** Borrador
> **Depende de:** SPEC 06
> **Fecha:** {fecha del contexto de sesión}
> **Objetivo:** Una frase que describe qué juego se va a construir e integrar.

## Alcance

**Incluido:**
- Componente `{NombreJuego}Game.tsx` con la interfaz GameProps.
- Registro en `GamePlayer.tsx` con `dynamic()` import.
- Fila en la tabla `games` de Supabase.
- [mecánicas concretas confirmadas en Fase 2]

**Fuera de alcance (para specs futuros):**
- [cosas mencionadas pero descartadas]

## Modelo de datos

### Fila en tabla `games`
[SQL INSERT concreto con todos los campos reales]

### Interfaz del componente
```ts
interface GameProps {
  paused: boolean;
  onScoreChange: (n: number) => void;
  onLivesChange: (n: number) => void;
  onLevelChange: (n: number) => void;
  onGameOver: () => void;
}
```

### Estado interno del juego (en `useRef`)
[estructura de estado concreta: posiciones, velocidades, entidades]

## Plan de implementación

1. Crear `components/games/{NombreJuego}Game.tsx` con esqueleto vacío que llama a `onGameOver()` al montar.
2. Implementar el loop de juego completo (mecánicas, colisiones, puntuación).
3. Añadir la clase `.cover-{slug}` en `app/globals.css` junto a las existentes.
4. Registrar en `components/GamePlayer.tsx`: añadir `dynamic()` import y nodo JSX condicional.
5. Ejecutar el SQL de inserción en Supabase y verificar que el juego aparece en `/games`.
6. Probar partida completa: score sube, lives cambian, game-over guarda score en `/hall-of-fame`.
7. `npm run lint` y `npm run build` sin errores.

## Criterios de aceptación

- [ ] El juego carga sin errores en la consola.
- [ ] [criterios booleanos específicos de la mecánica]
- [ ] El score se actualiza en tiempo real en el HUD durante la partida.
- [ ] Al perder todas las vidas se muestra la pantalla de game-over y se puede guardar el score.
- [ ] El juego aparece en el catálogo en `/games`.
- [ ] El score guardado aparece en `/hall-of-fame` bajo la pestaña del juego.
- [ ] `npm run lint` pasa sin errores.
- [ ] `npm run build` pasa sin errores.

## Decisiones tomadas y descartadas

| Decisión | Elegida | Descartada | Motivo |
|---|---|---|---|
| [decisiones de Fase 2] | | | |

## Riesgos identificados

| Riesgo | Mitigación |
|---|---|
| [si aplica] | |
```

### Fase 4 — Guardar el spec

1. Determina el siguiente número secuencial desde la lista de specs del contexto. Toma el mayor y añade uno, con cero a la izquierda.
2. Genera un slug kebab-case desde el objetivo: `juego-{nombre-slug}`.
3. Escribe el archivo en `specs/NN-juego-{slug}.md`.
4. No preguntes permiso para escribir el archivo. Anuncia la ruta en la confirmación final.
5. El estado por defecto es `Borrador`. **No lo marques como `Aprobado` automáticamente.**
6. Verifica que las dependencias referenciadas existan en `specs/`.
7. Confirma al usuario:
   - Ruta del archivo creado.
   - Recordatorio: cambiar el estado a `Aprobado` tras releerlo.
   - Próximo paso: `/nuevo-juego impl NN-juego-{slug}` para implementarlo.
   - **Para aquí.** No propongas código ni ninguna acción más.

---

## Modo B: Implementación

El argumento es `impl {spec-name}` donde `{spec-name}` es el identificador del spec a implementar.

Sigue estas cuatro fases en orden. **No avances si la anterior no completó correctamente.**

### Fase 1 — Identificar el spec

Extrae el nombre del spec quitando el prefijo `impl ` del argumento.

Busca el archivo en `specs/`. El usuario puede haber escrito el nombre completo (`07-juego-tetris`), solo el número (`07`), o solo el slug (`juego-tetris`). Intenta encontrar el archivo correcto en cualquiera de esos casos.

Si no lo encuentras, muestra los specs disponibles y pide al usuario que corrija el nombre.

### Fase 2 — Validar el estado del spec

Lee el archivo del spec. Busca la línea de estado (`**Estado:**` o `**Status:**` o equivalente en cualquier idioma).

**Regla absoluta:** solo continúas si el estado **significa "Aprobado"** (en cualquier idioma: `Approved`, `Aprobado`, `Aprovado`, `Approuvé`, etc.).

Cualquier otro estado (`Borrador`, `Draft`, `Implementado`, etc.) → muestra este mensaje y para:

```
❌ No puedo implementar este spec.

Estado actual: [ESTADO ENCONTRADO]
Solo trabajo con specs cuyo estado signifique "Aprobado".

Para continuar tienes dos opciones:
  1. Si el spec está listo, ábrelo y cambia el estado a "Aprobado" manualmente.
  2. Si necesita más trabajo, usa /nuevo-juego <descripción> para retomarlo.
```

### Fase 3 — Crear la rama git

Una vez confirmado el estado `Aprobado`:

0. Revisa `git status --short` del contexto. Si no está limpio, muestra los cambios pendientes y pregunta qué hacer. **No hagas stash ni commit por tu cuenta.**

1. Nombre de la rama: `spec-NN-juego-{slug}` derivado del nombre del archivo sin extensión.

2. Lee el flag `AutoCreateBranch` del contexto:
   - `true` (default): crea y cambia de rama sin preguntar.
   - `false`: pregunta `[y/N]` antes de crear la rama.

3. Si la rama ya existe: es una reanudación. Lee `git log --oneline` de la rama y dile al usuario qué pasos del plan ya parecen completados y desde cuál se propone reanudar. Espera confirmación antes de implementar.

4. Muestra confirmación:
   ```
   ✅ Listo para implementar.

   Spec:   specs/NN-juego-{slug}.md
   Rama:   spec-NN-juego-{slug}  (activa)
   Estado: Aprobado
   ```

5. Muestra el resumen del spec: objetivo, alcance, plan de implementación y criterios de aceptación. **No empieces a implementar aún.**

### Fase 4 — Implementar paso a paso

Tras mostrar el resumen, di:

```
Voy a implementar el spec siguiendo el plan de implementación exactamente.
Haré una pausa tras cada paso para que puedas revisar el diff.

¿Empezamos con el Paso 1?
```

Espera confirmación explícita antes de empezar.

**Reglas durante la implementación:**

- **Nunca hagas commit automáticamente.** Escribes el código y muestras el diff; el commit es decisión del usuario.
- **Implementa lo que dice el spec.** Si algo parece subóptimo, menciónalo como observación pero implementa lo acordado.
- **Patrón para el componente del juego:** sigue la estructura de `components/games/RocasGame.tsx` como referencia. Canvas con `useRef` para el estado del juego, `requestAnimationFrame` para el loop, y los cuatro callbacks de `GameProps`.
- **Patrón para GamePlayer.tsx:** añade el `dynamic()` import con `{ ssr: false }` y el condicional de detección `id === '{slug}'` siguiendo el mismo estilo que el bloque de `RocasGame`.

**Ritmo de trabajo:**

- Implementa un paso del plan.
- Muestra qué archivos tocaste y qué hiciste.
- Di: `Paso N completado. ¿Revisas el diff y me confirmas si continúo con el Paso N+1?`
- Espera confirmación antes de continuar.

**Al terminar el último paso:**

```
✅ Todos los pasos del plan están implementados.

Próximo paso: verifica los criterios de aceptación uno a uno.
Si todos pasan, actualiza el estado del spec a "Implementado" y haz el commit final antes de mergear.
```

---

## Reglas generales

- **En Modo A nunca escribas código.** Solo el archivo `.md` del spec al final.
- **Nunca asumas decisiones que el usuario no confirmó.** Si falta información, pregunta — en la Fase 2, que es donde pertenecen las preguntas.
- **Las respuestas deben estar en el mismo idioma que el prompt inicial.**
- **No re-preguntes en Fase 3 lo que ya se respondió en Fase 2.** Si la información está completa, escribe el spec entero y guárdalo.
