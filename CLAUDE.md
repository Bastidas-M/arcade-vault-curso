# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Project

Arcade Vault is an online platform for playing games and competing for the highest score. Users can browse a game catalog, play Canvas-based games, submit scores, and view the Hall of Fame leaderboard.

Development follows **Spec Driven Design** using the `/spec` and `/spec-impl` skills from [Klerith/fernando-skills](https://github.com/Klerith/fernando-skills), installed with:

```bash
npx skills@latest add Klerith/fernando-skills
```

Specs live in `specs/` and are numbered sequentially (`01-mvp-visual.md`, `02-home-y-about.md`, …).

## Commands

```bash
npm run dev     # dev server (Turbopack) at http://localhost:3000
npm run build   # production build
npm run start   # serve the production build
npm run lint    # ESLint 9 flat config (next core-web-vitals + typescript)
```

No test framework is configured yet.

## Stack and configuration notes

- **Next.js 16.4 (App Router) + React 19.3 + TypeScript.** APIs differ from older Next.js; consult `node_modules/next/dist/docs/` (`01-app`, `03-architecture`, …) before writing Next-specific code.
- `next.config.ts` enables `cacheComponents`, `partialPrefetching`, and `experimental.agentFeedback`. With Cache Components on, data fetching/caching follows the `"use cache"` / Suspense model rather than legacy route segment config — check the docs before using `dynamic`, `revalidate`, etc.
- **Tailwind CSS v4** is wired through a Turbopack CSS loader rule (`@tailwindcss/turbopack`), not PostCSS. Theme tokens live in `app/globals.css` via `@import "tailwindcss"` and `@theme inline` (there is no `tailwind.config.*`).
- Layout props use the generated global type `LayoutProps<"/">` (likewise `PageProps<...>`) rather than hand-written prop types.
- Path alias: `@/*` → project root.
- **Supabase** is used for the game catalog (`games` table) and global leaderboard (`scores` table). Client is initialized in `lib/supabase.ts`. Env vars required: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

## Architecture

### Routing (App Router)

| Route              | Page                           | Component                   |
| ------------------ | ------------------------------ | --------------------------- |
| `/home`            | `app/home/page.tsx`            | `components/Home.tsx`       |
| `/games`           | `app/games/page.tsx`           | `components/Library.tsx`    |
| `/games/[id]`      | `app/games/[id]/page.tsx`      | `components/GameDetail.tsx` |
| `/games/[id]/play` | `app/games/[id]/play/page.tsx` | `components/GamePlayer.tsx` |
| `/hall-of-fame`    | `app/hall-of-fame/page.tsx`    | `components/HallOfFame.tsx` |
| `/auth`            | `app/auth/page.tsx`            | `components/Auth.tsx`       |
| `/about`           | `app/about/page.tsx`           | `components/About.tsx`      |

### Key libraries

- `lib/types.ts` — shared TypeScript interfaces (`Game`, `ScoreRow`, `User`, `Route`, `RouteName`)
- `lib/routes.ts` — `routeToPath()` and `pathnameToRouteName()` helpers
- `lib/supabase.ts` — Supabase client + `ScoreRow` interface
- `lib/games.ts` — `fetchGames()`, `fetchGame()` from Supabase `games` table
- `lib/data.ts` — static fallback data
- `context/UserContext.tsx` — global user state (name)
- `hooks/useNavigate.ts` — programmatic navigation hook
- `app/api/contact/route.ts` — contact form API route (email sending)

### Games (Canvas 2D, `components/games/`)

Each game is a self-contained `'use client'` React component that renders a `<canvas>` and reports a score via an `onScore(score: number)` callback prop.
(see `references\implemeted-games.md`) when you need to check witch games are implemented.

| Component              | Game                     | Spec    |
| ---------------------- | ------------------------ | ------- |
| `RocasGame.tsx`        | ASTEROIDS (Rocks)        | Spec 04 |
| `CaidaGame.tsx`        | CAÍDA (Tetris-like)      | Spec 07 |
| `BloqueBusterGame.tsx` | BLOQUE BUSTER (Breakout) | Spec 08 |
| `SerpienteGame.tsx`    | SERPIENTE (Snake)        | Spec 09 |
| and more...            |

## Implemented Specs

- **Spec 01** — MVP visual: layout, Nav, homepage hero
- **Spec 02** — Home y About pages
- **Spec 03** — Contact form with email sending (`/api/contact`)
- **Spec 04** — ROCAS / ASTEROIDS game (Canvas 2D)
- **Spec 05** — Global leaderboard with Supabase (`hall-of-fame`)
- **Spec 06** — Game catalog from Supabase + ASTEROIDS canvas fix
- **Spec 07** — CAÍDA game (Tetris-like, Canvas 2D)
- **Spec 08** — BLOQUE BUSTER game (Breakout, Canvas 2D)
- **Spec 09** — SERPIENTE game (Snake, Canvas 2D) — _current branch_

## Agents

- `game-planer` (`.claude/agents/game-planer.md`) — planifica y decide qué juego encaja con la plataforma. Úsalo antes de `/nuevo-juego` o `/spec` para elegir el próximo juego. Registra sus sugerencias (pendientes, hechos, descartados) en `references/templates/game-suggestion-todo.md`; es el único archivo que escribe.
- `game-jam` (`.claude/agents/game-jam.md`) — recibe un tema y diseña 3 juegos Canvas 2D. Por cada uno crea `specs/game-jam/<game-id>/spec.md` y `specs/game-jam/<game-id>/game-design.md` (estado `Borrador`, sin número NN) para que los revises. No implementa código y solo escribe dentro de `specs/game-jam/`. Pásale la fecha en el prompt (no tiene Bash). Para llevar uno al flujo normal, promuévelo con `/nuevo-juego` o `/spec`.
- `skin-designer` (`.claude/agents/skin-designer.md`) — aplica skins (`clasico` default, `neon`, `retro`) a **un juego por invocación**, solo si está listado en `references/templates/game-with-themes.md` (Pendientes → Hechos, ese archivo es el registro). No toca la jugabilidad. Sin Bash: no corre lint/build. Pásale el id y la fecha en el prompt.
- `mobile-porter` (`.claude/agents/mobile-porter.md`) — audita y corrige que **un juego por invocación** (o la página de juego) se vea y se juegue bien en móvil portrait y escritorio, usando `specs/10-juegos-en-movil.md` como checklist. Usa Playwright (capturas en `.playwright-screenshots/`) y corre lint/build. Pásale el id y la fecha en el prompt.

- `game-performance-booster` (`.claude/agents/game-performance-booster.md`) — audita y corrige el rendimiento (React y canvas) de **un juego por invocación** usando `specs/13-optimizar-codigo-juegos.md` como checklist, sin cambiar reglas ni apariencia. Toma capturas antes/después si cambia el dibujo y corre lint/build. Pásale el id y la fecha en el prompt.

## Skills

- Usa siempre el skill `/frontend-design` para hacer interfaces de usuario.
- Usa `/spec` para crear una nueva especificación y `/spec-impl` para implementarla.
- Usa `/spec-impl-game <NN-spec>` para implementar el spec de un **juego**: sigue el flujo de `/spec-impl` y al terminar lanza en secuencia `skin-designer` y luego `mobile-porter`.
