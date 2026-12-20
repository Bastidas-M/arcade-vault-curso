# SPEC — Juego: ANILLOS

> **Estado:** Borrador
> **Depende de:** SPEC 06
> **Fecha:** 2026-12-19
> **Objetivo:** Implementar ANILLOS, un Frogger radial en Canvas 2D donde una sonda salta hacia el núcleo de un reactor cruzando anillos giratorios de pulsos y de plasma hasta acoplar 5 puertos.

---

## Alcance

**Incluido:**

- Componente `components/games/AnillosGame.tsx` (`'use client'`) con Canvas 2D y la interfaz `GameProps`.
- Canvas de 480 × 480 px con centro en (240, 240).
- 8 anillos concéntricos (índice 0 = exterior): salida, 3 de tráfico, seguro, 2 de plasma y atraque con 5 puertos.
- Controles `ArrowUp/Down/Left/Right` y `W/A/S/D`, con `preventDefault()` en las flechas, sin `e.repeat` y con 100 ms de enfriamiento.
- Rotación de los objetos de cada anillo con velocidad angular propia; arrastre de la sonda sobre los arcos de plasma.
- Temporizador por sonda, puntuación, 3 vidas y game-over.
- Niveles con multiplicador de velocidad, inversión del anillo de tráfico central (N3+) y arcos más cortos (N5+).
- Respeto al prop `paused`.
- Registro en `components/GamePlayer.tsx` (`id === 'anillos'`), incluida la exclusión del simulador de puntuación falsa.
- Fila en la tabla `games` y clase `.cover-anillos` en `app/globals.css`.

**Fuera de alcance (para specs futuros):**

- Cámara que sigue a la sonda.
- Bonus en los puertos y vida extra.
- Sonido, controles táctiles y HUD propio en el canvas.

---

## Modelo de datos

### Fila en tabla `games`

```sql
INSERT INTO games (id, title, short, long, cat, cover, color, best, plays)
VALUES (
  'anillos',
  'ANILLOS',
  'Salta al núcleo entre anillos de luz que giran.',
  'Una sonda de luz debe alcanzar el núcleo de un reactor saltando de anillo en anillo. Esquiva los pulsos que orbitan, cabalga los arcos de plasma y acopla cinco sondas en los puertos antes de que se agote el tiempo.',
  'ARCADE',
  'cover-anillos',
  'cyan',
  0,
  '0 partidas'
);
```

### Interfaz del componente (GameProps)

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

```ts
type RingKind = 'start' | 'traffic' | 'safe' | 'plasma' | 'dock';
type Phase = 'playing' | 'dying' | 'levelClear' | 'over';

interface Arc { a: number; span: number; } // ángulo inicial (rad) y amplitud (rad)

interface Ring {
  r: number;            // radio de la línea central en px
  kind: RingKind;
  omega: number;        // rad/s en nivel 1 (positivo = horario en pantalla)
  arcs: Arc[];          // pulsos (traffic) o plataformas (plasma); vacío en el resto
  reverses: boolean;    // invierte el sentido cada 6 s (anillo 2 desde N3)
  reverseT: number;     // s hasta la próxima inversión
}

interface GameState {
  probe: { ring: number; theta: number; hopT: number }; // ring 0–7, theta en rad
  rings: Ring[];
  ports: boolean[];     // 5 puertos, true = ocupado
  timeLeft: number;
  timeMax: number;
  maxRing: number;      // anillo más interior alcanzado en este intento
  score: number;
  lives: number;
  level: number;
  phase: Phase;
  phaseT: number;
  lastTime: number;
}
```

**Tabla de anillos (nivel 1):**

| Índice | Tipo | Radio (px) | Objetos | Amplitud (rad) | ω (rad/s) |
|---|---|---|---|---|---|
| 0 | start | 212 | — | — | — |
| 1 | traffic | 184 | 4 pulsos | 0,22 | +0,6 |
| 2 | traffic | 160 | 3 pulsos | 0,30 | −0,8 |
| 3 | traffic | 136 | 5 pulsos | 0,20 | +0,9 |
| 4 | safe | 112 | — | — | — |
| 5 | plasma | 88 | 3 arcos | 0,90 | −0,7 |
| 6 | plasma | 66 | 2 arcos | 1,30 | +0,9 |
| 7 | dock | 44 | 5 puertos | 0,50 cada uno | 0 |

**Reglas:**

- Puertos centrados en `θ = π/2 + k·2π/5` (k = 0…4); el primero está a las 6 en punto.
- Salida: anillo 0, `θ = π/2`.
- Paso lateral: `Δθ = 24 / r`. `ArrowLeft` suma `Δθ` (horario) y `ArrowRight` lo resta (antihorario).
- Semiancho angular de la sonda: `8 / r`. Los ángulos se normalizan a [−π, π) antes de comparar.
- Colisión con un pulso: solapamiento angular entre la sonda y el arco del pulso en el mismo anillo.
- En un anillo de plasma: la sonda muere si su `theta` no está dentro de ningún arco. Si lo está, `theta += omega · mult · dt`.
- Acople: al saltar al anillo 7, `|theta − centroPuerto| ≤ 0,25` y el puerto debe estar libre. Si no, muere.
- Multiplicador `min(2.2, 1 + 0.15·(nivel−1))`. Tiempo `max(20, 32 − 2·nivel)` s.
- N3+: el anillo 2 invierte `omega` cada 6 s y sus pulsos parpadean durante el segundo anterior.
- N5+: `span` de los arcos de plasma × 0,85.
- Puntuación: +10 por anillo nuevo, +50 + 10·`floor(timeLeft)` por acople, +1000 al completar los 5 puertos.

---

## Plan de implementación

1. Añadir `.cover-anillos` en `app/globals.css` (anillos concéntricos cian con `repeating-radial-gradient` y un núcleo brillante) y ejecutar el INSERT en Supabase. Verificar que aparece en `/games`.
2. Crear `components/games/AnillosGame.tsx` con un canvas de 480 × 480 que dibuja los anillos estáticos e inicializa los callbacks (3 vidas, 0 pts, nivel 1). Registrarlo en `GamePlayer.tsx` con `dynamic()`, `isAnillos`, el nodo JSX con `key={restartKey}`, y la exclusión en los dos `useEffect` del simulador.
3. Loop `requestAnimationFrame` con `dt` limitado a 0,05 s y pausa; rotación de pulsos y arcos.
4. Sonda, controles (flechas y WASD con `preventDefault`) y flecha de ayuda.
5. Colisiones con pulsos, vidas, fase `dying` y game-over.
6. Anillos de plasma: soporte y arrastre.
7. Puertos, temporizador como arco exterior y puntuación.
8. Niveles: multiplicador, inversión del anillo 2 y arcos más cortos.
9. Partida completa con guardado en `/hall-of-fame`.
10. `npm run lint` y `npm run build`.

---

## Criterios de aceptación

- [ ] El juego carga en `/games/anillos/play` sin errores en la consola y la puntuación no sube sola.
- [ ] ↑ mueve la sonda un anillo hacia el núcleo y ↓ uno hacia fuera; no puede salir del anillo 0.
- [ ] ← y → la desplazan 24 px de arco en sentido horario y antihorario.
- [ ] Las flechas no hacen scroll de la página.
- [ ] Los pulsos y arcos giran con la ω de la tabla.
- [ ] Tocar un pulso quita 1 vida.
- [ ] En un anillo de plasma fuera de un arco se pierde 1 vida; sobre un arco, la sonda gira con él.
- [ ] Acoplar en un puerto libre suma 50 + 10 × segundos restantes y lo deja iluminado.
- [ ] Saltar al anillo 7 fuera de un puerto, o a uno ocupado, quita 1 vida.
- [ ] Agotar el tiempo quita 1 vida.
- [ ] Completar los 5 puertos suma 1000, sube el nivel en el HUD y acelera los anillos.
- [ ] Desde el nivel 3, el anillo 2 invierte su sentido con aviso visual previo.
- [ ] Con 0 vidas aparece el modal FIN DEL JUEGO y el score se guarda en `/hall-of-fame`.
- [ ] PAUSA congela la simulación y el tiempo.
- [ ] El juego aparece en `/games` con la portada `.cover-anillos`.
- [ ] `npm run lint` y `npm run build` pasan sin errores.

---

## Decisiones tomadas y descartadas

| Decisión | Elegida | Descartada | Motivo |
|---|---|---|---|
| Geometría | Anillos concéntricos | Carriles rectos | Distingue la propuesta de `cruce-neon` (**decisión propia**) |
| Cámara | Fija | Cámara que rota con la sonda | La rotación continua sobre el plasma marea (**decisión propia**) |
| Mapeo de ←/→ | ← horario, → antihorario | ← antihorario | Es natural en la mitad inferior, donde empieza la sonda (**decisión propia, revisar**) |
| Paso lateral | Arco constante de 24 px | Ángulo fijo | Un ángulo fijo hace los anillos interiores injugables |
| Color | cyan | yellow | Encaja con el reactor; repite el par ARCADE/cyan de `bloque-buster` (**revisar**) |
| Bonus y vida extra | Fuera de alcance | Incluirlos | Mantener el primer spec acotado |

---

## Riesgos identificados

| Riesgo | Mitigación |
|---|---|
| Las flechas hacen scroll | `preventDefault()` en `ArrowUp/Down/Left/Right` |
| Simulador de puntuación falsa activo | Añadir `isAnillos` a las condiciones y dependencias de los dos `useEffect` de `GamePlayer.tsx` |
| Errores de envoltura angular | Normalizar a [−π, π) con una función única |
| Controles confusos en la mitad superior | Flecha circular de ayuda alrededor de la sonda |
| Callbacks obsoletos en el loop | Patrón `callbacksRef`, como en `SerpienteGame.tsx` |
