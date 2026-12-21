---
name: spec-impl-game
description: Implementa un spec aprobado de un juego siguiendo exactamente el flujo de /spec-impl y, al terminar, lanza en secuencia los agentes skin-designer y luego mobile-porter sobre ese juego.
disable-model-invocation: true
argument-hint: <NN-spec-name>
allowed-tools: Read, Glob, Grep, Edit, Write, Agent, AskUserQuestion, Bash(git status:*), Bash(git branch:*), Bash(git checkout:*), Bash(git log:*), Bash(git diff:*), Bash(git stash:*), Bash(cat:*), Bash(ls:*), Bash(date:*)
---

# /spec-impl-game — /spec-impl + skin-designer + mobile-porter

## Contexto de sesión

Fecha de hoy (úsala tal cual en los prompts de los agentes, nunca la inventes):
!`date +%F`

Estado del repositorio:
!`git status --short`

Rama actual:
!`git branch --show-current`

Specs disponibles:
!`ls specs/ 2>/dev/null || echo "La carpeta specs/ no existe"`

Configuración de rama:
!`cat specs/.spec-config.yml 2>/dev/null || echo "AutoCreateBranch: true (default, sin archivo de config)"`

---

## Instrucciones

El argumento recibido es: `$ARGUMENTS`

Este comando tiene dos partes. **No pases a la Parte 2 si la Parte 1 no terminó por completo.**

---

### Parte 1 — Implementación (idéntica a /spec-impl)

1. Lee `.claude/skills/spec-impl/SKILL.md`.
2. Ejecuta sus **cuatro fases tal cual** (identificar spec, validar estado "Aprobado", crear/cambiar rama, implementar paso a paso con pausas), usando `$ARGUMENTS` como argumento y el contexto de sesión de arriba en lugar de su bloque de contexto.
3. Respeta todas sus reglas: no avanzar si una fase falla, esperar confirmación del usuario antes de cada paso, no commits automáticos, implementar solo lo que dice el spec, detenerse ante ambigüedades.
4. Si en cualquier momento se detiene (spec no aprobado, spec no encontrado, el usuario no confirma, cambios sin commitear sin resolver, etc.), **este comando también se detiene y no lanza ningún agente**.

Sustituye únicamente el mensaje final de `/spec-impl` ("All steps of the plan are implemented…") por el flujo de la Parte 2.

---

### Parte 2 — Agentes en secuencia

Solo cuando el **último paso del plan** esté implementado y el usuario lo haya revisado.

#### 2.1 Preparación

1. Obtén el `id` del juego (el slug usado en `components/GamePlayer.tsx`, `id === '<slug>'`, o la fila de `games` del spec) y su título.
2. Si el spec **no es de un juego**, avísalo y no lances agentes.
3. Confirma que el juego consta en `references/implemeted-games.md`. Si falta, avisa al usuario y detente (ambos agentes lo exigen).
4. Si el `id` **no está** en `references/templates/game-with-themes.md`, añade bajo **Pendientes** la línea `- [ ] \`<id>\` — <TÍTULO>`. Es la única edición permitida fuera del spec; el usuario la autorizó al invocar este comando. No toques otras líneas.

#### 2.2 Lanzar los agentes — uno después del otro, nunca en paralelo

1. Llama a `Agent` con `subagent_type: "skin-designer"` y un prompt como:
   `Aplica skins al juego "<id>". Fecha de hoy: <fecha>.`
   **Espera su informe completo** antes de hacer cualquier otra cosa.
2. Solo después, llama a `Agent` con `subagent_type: "mobile-porter"` y un prompt como:
   `Revisa móvil del juego "<id>". Fecha de hoy: <fecha>.`
3. Una sola llamada a `Agent` por mensaje. Nunca emitas ambas a la vez ni en segundo plano.
4. Si `skin-designer` falla o se detiene (p. ej. no pudo completar las 3 skins), informa y pregunta al usuario si continuar con `mobile-porter`.

#### 2.3 Cierre

Muestra un resumen breve con:

- Informe resumido de `skin-designer` y de `mobile-porter` (qué cambiaron, decisiones a revisar).
- Recordatorio: `skin-designer` no puede correr lint/build; `mobile-porter` sí y su resultado va en su informe. Si hace falta, corre `npm run lint` y `npm run build`.
- Siguiente paso: verificar los criterios de aceptación del spec uno a uno; si pasan, cambiar el estado a "Implementado" y hacer el commit final. **Nunca commitees automáticamente.**

---

## Reglas generales

- Responde en el mismo idioma que el usuario.
- No cambies el spec ni implementes cosas fuera de su alcance.
- Los agentes tienen su propio alcance; no les pidas nada más que lo indicado.
