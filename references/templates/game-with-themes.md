# Juegos con skins (skin-designer)

Registro de los juegos a los que se les aplican skins (`clasico` default, `neon`, `retro`).
El usuario añade aquí, en **Pendientes**, los juegos que quiere que reciban skins. El agente `skin-designer` solo trabaja sobre juegos listados aquí, de uno en uno, y al terminar lo mueve a **Hechos**.

Formato de línea: `- [ ] \`id\` — TÍTULO`(pendiente) ·`- [x] \`id\` — TÍTULO · skins: clasico, neon, retro · aplicado AAAA-MM-DD · archivos` (hecho)

## Estado de skins por juego (juegos implementados)

Verificado en `components/games/` el 2026-12-19. Los juegos que no están en Pendientes no serán tocados por el agente hasta que el usuario los añada.

| id              | Título        | Componente             | clasico | neon | retro | Estado    |
| --------------- | ------------- | ---------------------- | ------- | ---- | ----- | --------- |
| `rocas`         | ROCAS         | `RocasGame.tsx`        | ✅      | ✅   | ✅    | Completo  |
| `caida`         | CAÍDA         | `CaidaGame.tsx`        | ✅      | ✅   | ✅    | Completo  |
| `bloque-buster` | BLOQUE BUSTER | `BloqueBusterGame.tsx` | ❌      | ❌   | ❌    | Sin skins |
| `serpiente`     | SERPIENTE     | `SerpienteGame.tsx`    | ✅      | ✅   | ✅    | Completo  |
| `cruce-neon`    | CRUCE NEÓN    | `CruceNeonGame.tsx`    | ❌      | ❌   | ❌    | Sin skins |

## Pendientes

## Hechos

- [x] `frogger` — FROGGER · skins: clasico (default), neon, retro · aplicado 2026-12-20 · `components/games/FroggerGame.tsx`, `lib/skins.ts`, `components/GamePlayer.tsx`
- [x] `rocas` — ROCAS · skins: clasico (default), neon, retro · aplicado 2026-12-19 · `components/games/RocasGame.tsx`, selector en `components/GamePlayer.tsx`
- [x] `serpiente` — SERPIENTE · skins: clasico (default), neon, retro · aplicado 2026-12-20 · `components/games/SerpienteGame.tsx`
- [x] `caida` — CAÍDA · skins: clasico (default), neon, retro · aplicado 2026-12-20 · `components/games/CaidaGame.tsx`
