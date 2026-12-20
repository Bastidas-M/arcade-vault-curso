# Game design — CRUCE NEÓN

> **Id:** `cruce-neon`
> **Categoría:** ARCADE · **Color:** magenta
> **Fecha:** 2026-12-19
> **Estado:** Borrador (propuesta game-jam)

---

## Tema y cómo se interpreta

**Tema:** "Frogger neón: cruza autopistas de luz y ríos de plasma hasta ocupar 5 bases".

**Interpretación (literal, mecánica clásica):** es el Frogger de 1981 traducido a la estética de Arcade Vault. Se mantiene la estructura canónica de pantalla única:

1. Una franja de salida segura abajo.
2. Una **autopista de luz** de 5 carriles con vehículos que hay que esquivar.
3. Una mediana segura.
4. Un **río de plasma** de 5 carriles donde tocar el plasma mata y hay que viajar sobre plataformas.
5. Un muro superior con **5 bases** que hay que ocupar para completar el nivel.

Es la interpretación más fiel al tema y la de menor esfuerzo: es un juego de cuadrícula, sin física y sin IA.

## Pitch de una línea

Salta carril a carril entre motos de luz y barras de plasma a la deriva hasta llenar las 5 bases antes de que se agote el tiempo.

## Mecánica central: qué hace el jugador cada segundo

- **Lee los huecos** del carril siguiente y espera el momento.
- **Salta una celda** (arriba, abajo, izquierda o derecha) con una pulsación.
- En la autopista, **evita** que su hitbox se solape con un vehículo.
- En el río, **aterriza sobre una plataforma**. La plataforma lo arrastra lateralmente, así que tiene que corregir la posición antes de que lo saque de la pantalla.
- Vigila la **barra de tiempo** y elige a qué base apuntar. Las bases ocupadas o el muro matan.

El ciclo dura de 10 a 25 s por rana. Cada rana que llega a una base reinicia el ciclo desde abajo.

## Controles

| Acción | Teclas |
|---|---|
| Saltar arriba | `ArrowUp` o `W` |
| Saltar abajo | `ArrowDown` o `S` |
| Saltar izquierda | `ArrowLeft` o `A` |
| Saltar derecha | `ArrowRight` o `D` |
| Pausa | Botón PAUSA del HUD de `GamePlayer` (prop `paused`) |

- Un salto por pulsación. Se ignoran las repeticiones automáticas (`e.repeat === true`).
- Hay un enfriamiento de 100 ms entre saltos. Coincide con la animación de salto.
- `preventDefault()` en las cuatro flechas para que la página no haga scroll.
- No se puede salir de la pantalla saltando: el salto se ignora. Salir de la pantalla **arrastrado** por una plataforma sí mata.

## Puntuación

| Evento | Puntos |
|---|---|
| Avanzar a una fila nunca alcanzada en este intento | +10 |
| Rana llega a una base libre | +50 |
| Bonus de tiempo al llegar a una base | +10 por cada segundo entero restante |
| La base tenía el **chip de datos** activo | +200 |
| Ocupar las 5 bases (nivel completado) | +1000 |

- El avance solo puntúa filas nuevas. Ir y volver no da puntos, así que no se puede "farmear".
- Máximo por intento sin bonus: 11 filas × 10 = 110 pts.
- **Vida extra** una única vez al alcanzar 10 000 pts.

## Vidas y condición de game-over

- **3 vidas.** Es el valor por defecto que `GamePlayer` muestra al arrancar.
- Se pierde una vida si:
  1. un vehículo toca a la rana en la autopista;
  2. la rana está en un carril del río y su centro no está sobre una plataforma sólida (incluye las cápsulas sumergidas);
  3. una plataforma arrastra el centro de la rana fuera del canvas;
  4. se agota el tiempo;
  5. la rana salta a la fila de bases fuera de una bahía o a una bahía ya ocupada.
- Tras morir hay una animación de 700 ms (anillo de partículas magenta). Después la rana reaparece en la salida con el tiempo al máximo.
- Con 0 vidas, al terminar la animación de muerte, se llama a `onGameOver()` y el loop se detiene.

## Progresión de niveles

El nivel sube cuando las 5 bases están ocupadas. Las bases se vacían y todo acelera.

| Nivel | Multiplicador de velocidad | Tiempo por rana | Novedad |
|---|---|---|---|
| 1 | ×1,00 | 30 s | Plataformas siempre sólidas |
| 2 | ×1,15 | 28 s | Las cápsulas de la fila 4 se sumergen por ciclos |
| 3 | ×1,30 | 26 s | Las cápsulas de la fila 2 también se sumergen |
| 4 | ×1,45 | 24 s | +1 vehículo en las filas 9 y 11 |
| 5 | ×1,60 | 22 s | — |
| 6–8 | +0,15 por nivel | 20 s | — |
| 9+ | ×2,20 (tope) | 20 s | Dificultad máxima estable |

Fórmulas: `mult = min(2.2, 1 + 0.15 · (nivel − 1))` y `tiempo = max(20, 32 − 2 · nivel)`.

## Estética neón

- **Fondo:** `#0a0a18`, el mismo del resto de la plataforma.
- **Rana:** magenta `#ff006e` (color del juego) con `shadowBlur` 12, ojos cian y un "rebote" de escala al saltar.
- **Autopista de luz:** asfalto `#05050d` con líneas discontinuas cian (alpha 0,3) entre carriles. Los vehículos son rectángulos redondeados con un halo doble (trazo ancho de baja opacidad + relleno brillante): motos cian, coches amarillos, bólidos blancos con halo cian, deslizadores verdes y camiones cian largos.
- **Río de plasma:** degradado vertical `#12002a → #001a2a` con 2 o 3 ondas senoidales animadas (alpha 0,25). Las barras de plasma son cápsulas alargadas cian brillante. Las cápsulas sumergibles son círculos verdes que parpadean antes de hundirse y se ven al 15 % de opacidad cuando están hundidas.
- **Aceras (salida y mediana):** violeta `#1a0030` con borde magenta.
- **Muro y bases:** muro `#1a0030`, 5 bahías con corchetes magenta brillantes. Una base ocupada muestra la silueta de la rana fija. El chip de datos es un rombo amarillo pulsante.
- **Barra de tiempo:** franja inferior. Verde por encima del 50 %, amarilla entre el 25 % y el 50 %, magenta por debajo del 25 %.
- **Banner de nivel:** texto "NIVEL N" centrado durante 1,5 s.

## Categoría y color

- **ARCADE:** es un juego de reflejos y timing con puntuación acumulativa, la definición de ARCADE en el catálogo (como `bloque-buster` y `serpentina`). No es puzzle ni shooter.
- **magenta:** es el color de la rana protagonista y contrasta con el cian dominante de carriles y plasma. Entre los implementados solo `caida` usa magenta y en otra categoría, así que el ARCADE magenta no se repite.

## Riesgos de diseño

| Riesgo | Por qué importa | Mitigación |
|---|---|---|
| Ya existe `ranaria` (Frogger) en el seed del catálogo | Dos Frogger en `/games` confunden al jugador | `ranaria` es un placeholder sin componente. El usuario decide si lo borra o lo oculta (fuera de este spec) |
| Dificultad injusta en el río a ×2,2 | Los huecos pueden quedar imposibles | Espaciado fijo por carril, calculado para que siempre haya plataforma alcanzable; solo cambia la velocidad |
| Cápsulas sumergidas sin aviso | Muertes que se sienten arbitrarias | 0,6 s de parpadeo antes de hundirse, durante los cuales siguen siendo sólidas |
| Posición X continua en el río frente a una cuadrícula en tierra | La rana queda desalineada en la autopista | Al saltar a una fila de tierra la X se ajusta a la columna más cercana |
| `shadowBlur` en muchos objetos baja los FPS | El juego se siente lento | `shadowBlur` solo en la rana, las bases y el chip; los vehículos usan halo por doble trazo |
