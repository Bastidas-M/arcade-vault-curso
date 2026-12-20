# Sugerencias de juegos (game-planer)

## Pendientes

### Top 5 recomendados (ronda del 2026-12-19, uno por género)
- [ ] `cruce-neon` — CRUCE NEÓN (ARCADE, magenta) — Frogger neón: cruza autopistas de luz y ríos de plasma hasta ocupar 5 bases · puntaje 29/35 · sugerido 2026-12-19 · ARCADE de cruce: mecánica nueva, contrato score/vidas/nivel completo, esfuerzo bajo
- [ ] `eco` — ECO (PUZZLE, yellow) — Simon neón: repite secuencias de luces cada vez más largas y rápidas · puntaje 29/35 · sugerido 2026-12-19 · PUZZLE de memoria distinto de caida, el más barato
- [ ] `duelo-neon` — DUELO NEÓN (VERSUS, magenta) — Pong neón contra una CPU que se vuelve más rápida en cada nivel · puntaje 28/35 · sugerido 2026-12-19 · VERSUS: primer juego de la categoría, el más barato de construir y encaja con score/vidas/nivel
- [ ] `invasores` — INVASORES (SHOOTER, green) — Space Invaders neón: formación 5x11 que baja y acelera, escudos destructibles y platillo bonus · puntaje 28/35 · sugerido 2026-12-19 · SHOOTER de eje fijo, distinto de rocas
- [ ] `pulso` — PULSO (ARCADE, magenta) — Flappy neón: impulsa un orbe de luz entre pilares sin tocarlos · puntaje 28/35 · sugerido 2026-12-19 · reflejos de un solo botón, sesiones de 30–90 s, ideal para el Hall of Fame

### Alternativas
- [ ] `carrera-neon` — CARRERA NEÓN (ARCADE, yellow) — Runner neón: salta y agáchate para esquivar obstáculos cada vez más rápidos · puntaje 27/35 · sugerido 2026-12-19 · alternativa casi igual de buena a pulso
- [ ] `estela` — ESTELA (VERSUS, cyan) — Motos de luz estilo Tron contra la CPU · puntaje 26/35 · sugerido 2026-12-19 · también es VERSUS, pero se juega casi igual que serpentina
- [ ] `laberinto` — LABERINTO (ARCADE, yellow) — Pac-Man neón con fantasmas · puntaje 26/35 · sugerido 2026-12-19 · alto valor para el Hall of Fame, pero la IA de los fantasmas sube el esfuerzo
- [ ] `fusion` — FUSIÓN (PUZZLE, cyan) — 2048 neón: desliza y fusiona fichas · puntaje 25/35 · sugerido 2026-12-19 · no tiene vidas de forma natural y las partidas son largas
- [ ] `salto-neon` — SALTO NEÓN (ARCADE, yellow) — Salto vertical sin fin entre plataformas · puntaje 25/35 · sugerido 2026-12-19 · barato, pero no encaja bien con vidas y nivel
- [ ] `esquiva` — ESQUIVA (ARCADE, cyan) — Esquiva oleadas radiales de proyectiles tipo Super Hexagon · puntaje 25/35 · sugerido 2026-12-19 · muy competitivo, pero con patrones costosos de diseñar
- [ ] `enjambre` — ENJAMBRE (SHOOTER, magenta) — Galaga neón con enemigos en picado · puntaje 25/35 · sugerido 2026-12-19 · más caro, evolución natural de invasores
- [ ] `hockey-neon` — HOCKEY NEÓN (VERSUS, cyan) — Air hockey neón contra la CPU controlado con el ratón · puntaje 24/35 · sugerido 2026-12-19 · VERSUS alternativo, controles con ratón distintos a Pong
- [ ] `defensa-misil` — DEFENSA MISIL (SHOOTER, yellow) — Missile Command: intercepta misiles con el ratón · puntaje 24/35 · sugerido 2026-12-19 · repite SHOOTER y el color de rocas
- [ ] `burbujas` — BURBUJAS (PUZZLE, green) — Puzzle Bobble: dispara burbujas y junta 3 del mismo color · puntaje 24/35 · sugerido 2026-12-19 · cuesta más (rejilla hexagonal y bolas colgando)
- [ ] `minas` — MINAS (PUZZLE, green) — Buscaminas neón contra reloj · puntaje 23/35 · sugerido 2026-12-19 · poco competitivo en el Hall of Fame
- [ ] `ritmo` — RITMO (ARCADE, magenta) — Pulsa en 4 carriles cuando las notas lleguen a la línea · puntaje 23/35 · sugerido 2026-12-19 · sincronizar el audio es costoso y arriesgado

## Hechos
- [x] `rocas` — ROCAS · spec 04
- [x] `caida` — CAÍDA · spec 07
- [x] `bloque-buster` — BLOQUE BUSTER · spec 08
- [x] `serpentina` — SERPENTINA · spec 09 · OJO: `GamePlayer.tsx` compara `id === 'serpiente'`; verificar el id real en Supabase

## Descartados
- [-] `arkanoid` — ARKANOID · repite bloque-buster (Breakout). El material de references/started-games/04-arkanoid sirve mejor para un spec de power-ups/niveles de bloque-buster que para un juego nuevo
- [-] `tanques` — TANQUES · esfuerzo alto (IA con búsqueda de caminos y colisiones con muros) y se solapa con SHOOTER
- [-] `escalada` — ESCALADA (Donkey Kong) · 22/35, física, escaleras y diseño de niveles caros para un solo componente
- [-] `columnas` — COLUMNAS · piezas que caen en un pozo, demasiado parecido a caida (Tetris)
