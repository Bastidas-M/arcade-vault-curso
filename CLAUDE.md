# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Project

Arcade Vault is an online platform for playing games and competing for the highest score. Users can browse a game catalog, play Canvas-based games, submit scores, and view the Hall of Fame leaderboard. Guests can play; only signed-in users can save scores.

Development follows **Spec Driven Design** using the `/spec` and `/spec-impl` skills from [Klerith/fernando-skills](https://github.com/Klerith/fernando-skills), installed with:

```bash
npx skills@latest add Klerith/fernando-skills
```

Specs live in `specs/` and are numbered sequentially (`01-mvp-visual.md`, `02-home-y-about.md`, …). Game-jam proposals live in `specs/game-jam/<game-id>/`, without a number.

## Commands

```bash
npm run dev     # dev server (Turbopack) at http://localhost:3000
npm run build   # production build
npm run start   # serve the production build
npm run lint    # ESLint 9 flat config (next core-web-vitals + typescript)
npm run perf    # frame-time matrix → references/performance/results.md (needs build + start)
```

No test framework is configured yet.

A `PostToolUse` hook (`.claude/hooks/format-and-lint.js`) runs Prettier and `eslint --fix` on every file written or edited.

## Stack and configuration notes

- **Next.js 16.4 (App Router) + React 19.3 + TypeScript.** APIs differ from older Next.js; consult `node_modules/next/dist/docs/` (`01-app`, `03-architecture`, …) before writing Next-specific code.
- `next.config.ts` enables `cacheComponents`, `partialPrefetching`, and `experimental.agentFeedback`. With Cache Components on, data fetching/caching follows the `"use cache"` / Suspense model rather than legacy route segment config — check the docs before using `dynamic`, `revalidate`, etc.
- **Tailwind CSS v4** is wired through a Turbopack CSS loader rule (`@tailwindcss/turbopack`), not PostCSS. Theme tokens live in `app/globals.css` via `@import "tailwindcss"` and `@theme inline` (there is no `tailwind.config.*`).
- Layout props use the generated global type `LayoutProps<"/">` (likewise `PageProps<...>`) rather than hand-written prop types.
- Path alias: `@/*` → project root.
- **Supabase** is used for authentication, the game catalog (`games` table) and the global leaderboard (`scores` table). Public reads use the client in `lib/supabase.ts`; anything that needs the session uses `lib/supabase/client.ts` (browser) or `lib/supabase/server.ts` (server). Env vars required: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

## Architecture

### Authentication (Spec 14)

- Supabase Auth with email + password and mandatory email confirmation. The confirmation link lands on `app/auth/confirm/route.ts`.
- The session lives in cookies. `proxy.ts` (Next 16 replacement for `middleware`) refreshes it and redirects: `/account` without a session goes to `/auth`, and `/auth` with a session goes to `/account`. Every other route is public. This is an optimistic check; data is protected by RLS.
- `context/UserContext.tsx` exposes `user` (`id`, `name`, `email`), `loading` and `signOut`. `name` is `profiles.username`.
- `profiles` rows are created by the `handle_new_user` trigger from the `username` sent at sign-up, so creating a user by hand in the dashboard fails.
- RLS: `scores` accepts inserts only from authenticated users, with their own `user_id` and `username`. Rows from before Spec 14 have `user_id` null.
- New tables need an explicit `grant`: an RLS policy alone is not enough in this project.

### Security (Spec 15)

- `next.config.ts` sends security headers on every route (`nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, HSTS, `Permissions-Policy`). There is no CSP.
- New passwords need 8+ characters with lowercase, uppercase, digit and symbol. `lib/password.ts` only warns; Supabase "Password requirements" enforces it, so keep both in sync. Login does not check it.
- Supabase dashboard settings: sign-ups and sign-ins limited to 10 per 5 minutes per IP; `EXECUTE` on `handle_new_user()` revoked from `public`, `anon` and `authenticated`.
- Accepted Security Advisor warning: `auth_leaked_password_protection` (needs the Pro plan).

- The SQL was run by hand in the dashboard (no migrations folder); it is recorded in `specs/14-autenticacion-usuarios.md` and `specs/15-seguridad-basica.md`. Custom SMTP is still pending: the default one only mails project team members.

### Routing (App Router)

`/` redirects to `/home` (`next.config.ts`).

| Route              | Page                           | Component                   |
| ------------------ | ------------------------------ | --------------------------- |
| `/home`            | `app/home/page.tsx`            | `components/Home.tsx`       |
| `/games`           | `app/games/page.tsx`           | `components/Library.tsx`    |
| `/games/[id]`      | `app/games/[id]/page.tsx`      | `components/GameDetail.tsx` |
| `/games/[id]/play` | `app/games/[id]/play/page.tsx` | `components/GamePlayer.tsx` |
| `/hall-of-fame`    | `app/hall-of-fame/page.tsx`    | `components/HallOfFame.tsx` |
| `/auth`            | `app/auth/page.tsx`            | `components/Auth.tsx`       |
| `/account`         | `app/account/page.tsx`         | `components/Account.tsx`    |
| `/about`           | `app/about/page.tsx`           | `components/About.tsx`      |
| `/auth/confirm`    | `app/auth/confirm/route.ts`    | — (route handler)           |

The two `[id]` pages render the component through a `*Client.tsx` wrapper in the same folder.

### Key files

- `lib/types.ts` — shared interfaces (`Game`, `ScoreRow`, `User`, `Route`, `RouteName`)
- `lib/routes.ts` — `routeToPath()` and `pathnameToRouteName()` helpers
- `lib/supabase.ts` — Supabase client + its own `ScoreRow` (DB row, different from the one in `lib/types.ts`)
- `lib/supabase/client.ts`, `lib/supabase/server.ts` — `@supabase/ssr` helpers that carry the user session
- `lib/games.ts` — `fetchGames()`, `fetchGame()` from the `games` table
- `lib/data.ts` — `seededScores()`, fake scores used by `GameDetail`
- `lib/password.ts` — password requirements shown on sign-up
- `lib/gameStats.ts`, `lib/statEmitter.ts` — score/lives/level store and emit-on-change helper
- `lib/canvasGlow.ts` — cached glow drawing (use instead of `shadowBlur` in game loops)
- `lib/skins.ts` — skin ids and `SKINNABLE_GAMES`
- `lib/touchLayouts.ts` — touch gamepad key mapping per game
- `hooks/useResponsiveCanvas.ts` — canvas scaling
- `hooks/useNavigate.ts` — programmatic navigation
- `components/GameHud.tsx`, `components/TouchControls.tsx` — play page HUD and mobile gamepad
- `context/UserContext.tsx` — Supabase session and profile name
- `proxy.ts` — refreshes the auth session cookies and guards `/account` and `/auth`
- `app/api/contact/route.ts` — contact form API route (email sending)

### Games (Canvas 2D, `components/games/`)

Each game is a self-contained `'use client'` component that renders a `<canvas>`. Props: `paused`, `onScoreChange`, `onLivesChange`, `onLevelChange`, `onGameOver`, plus `skin` for games listed in `SKINNABLE_GAMES`. `components/GamePlayer.tsx` maps each game id to its component; ids without one show a placeholder arena.

| id              | Component              | Game                     | Spec                                        | Skins |
| --------------- | ---------------------- | ------------------------ | ------------------------------------------- | ----- |
| `rocas`         | `RocasGame.tsx`        | ASTEROIDS (Rocks)        | `specs/04-juego-rocas.md`                   | Yes   |
| `caida`         | `CaidaGame.tsx`        | CAÍDA (Tetris-like)      | `specs/07-juego-caida.md`                   | Yes   |
| `bloque-buster` | `BloqueBusterGame.tsx` | BLOQUE BUSTER (Breakout) | `specs/08-juego-bloque-buster.md`           | No    |
| `serpiente`     | `SerpienteGame.tsx`    | SERPIENTE (Snake)        | `specs/09-juego-serpiente.md`               | Yes   |
| `cruce-neon`    | `CruceNeonGame.tsx`    | CRUCE NEÓN               | `specs/game-jam/cruce-neon/spec.md`         | No    |
| `frogger`       | `FroggerGame.tsx`      | FROGGER                  | `specs/game-jam/frogger/01-frogger-core.md` | Yes   |

Registry of implemented games: `references/implemeted-games.md`.

**Known mismatches with the Supabase `games` table** (checked 2026-12-22):

- Both `serpiente` and `serpentina` exist; only `serpiente` has a component (the registry says `serpentina`).
- `cruce-neon` has a component but is not in the catalog.
- `duelo-pixel`, `gloton`, `invasores`, `ranaria` and `serpentina` are in the catalog without a component.

## Implemented Specs

- **Spec 01** — MVP visual: layout, Nav, homepage hero
- **Spec 02** — Home y About pages
- **Spec 03** — Contact form with email sending (`/api/contact`)
- **Spec 04** — Two specs share this number: Supabase base helpers, and the ROCAS / ASTEROIDS game
- **Spec 05** — Global leaderboard with Supabase (`hall-of-fame`)
- **Spec 06** — Game catalog from Supabase + ASTEROIDS canvas fix
- **Spec 07** — CAÍDA game
- **Spec 08** — BLOQUE BUSTER game
- **Spec 09** — SERPIENTE game
- **Spec 10** — Games playable on mobile (portrait)
- **Spec 11** — Neon gamepad on mobile
- **Spec 12** — Mobile performance: measurement and optimization
- **Spec 13** — Game code optimization (React and canvas)
- **Spec 14** — Sign-up, login and authentication (Supabase Auth)
- **Spec 15** — Basic security: headers, protected `/account`, strong passwords, Supabase hardening

## Agents

Full definition of each one in `.claude/agents/<name>.md`; read it before invoking.

- `game-planer` — decide qué juego conviene construir a continuación.
- `game-jam` — diseña 3 juegos a partir de un tema (no implementa).
- `skin-designer` — aplica skins a un juego.
- `mobile-porter` — revisa y corrige un juego en móvil y escritorio.
- `game-performance-booster` — audita y corrige el rendimiento de un juego.
- `security-guard` — audita y corrige la seguridad de la aplicación y de la base de datos.

## Skills

Project skills live in `.claude/skills/`.

- Usa siempre el skill `/frontend-design` para hacer interfaces de usuario.
- Usa `/spec` para crear una nueva especificación y `/spec-impl` para implementarla.
- Usa `/nuevo-juego <descripción>` para diseñar el spec de un juego y `/nuevo-juego impl <NN-slug>` para implementarlo.
- Usa `/spec-impl-game <NN-spec>` para implementar el spec de un **juego**: sigue el flujo de `/spec-impl` y al terminar lanza en secuencia `skin-designer` y luego `mobile-porter`.
