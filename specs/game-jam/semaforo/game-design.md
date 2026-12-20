# Game design — SEMÁFORO

> **Id:** `semaforo`
> **Categoría:** PUZZLE · **Color:** yellow
> **Fecha:** 2026-12-19
> **Estado:** Borrador (propuesta game-jam)

---

## Tema y cómo se interpreta

**Tema:** "Frogger neón: cruza autopistas de luz y ríos de plasma hasta ocupar 5 bases".

**Interpretación (rol invertido):** el jugador ya no es quien cruza, sino **el controlador del cruce**. Desde la franja de salida, unos viajeros de luz caminan solos en línea recta hacia una de las 5 bases. El jugador abre y cierra los carriles:

- Cortar un carril de **autopista** vuelve intangibles sus vehículos.
- Cortar un carril de **río de plasma** tiende un puente.

Cada carril cortado acumula **presión**. Si la presión llega al máximo, el carril revienta. Es un puzzle de atención repartida y gestión de recursos en tiempo real.

## Pitch de una línea

Controla los semáforos de una autopista de luz y los puentes de un río de plasma para que los viajeros lleguen a salvo a las 5 bases sin que ningún carril reviente.

## Mecánica central: qué hace el jugador cada segundo

- Ve qué viajeros están a punto de entrar en cada carril.
- Corta ese carril justo a tiempo y lo reabre en cuanto el viajero lo deja atrás.
- Vigila los 6 medidores de presión para no dejar ningún carril cortado demasiado tiempo.
- Prioriza cuando varios viajeros llegan a la vez a carriles distintos.

## Controles

| Acción | Entrada |
|---|---|
| Cortar o abrir un carril directamente | Teclas `1`–`6` (1 = carril más cercano a la salida) |
| Seleccionar carril | `ArrowUp` / `ArrowDown` |
| Cortar o abrir el carril seleccionado | `Space` |
| Cortar o abrir con ratón | Clic sobre la fila del carril |

`preventDefault()` en `ArrowUp`, `ArrowDown` y `Space`, que hacen scroll.

## Puntuación

| Evento | Puntos |
|---|---|
| Viajero llega a su base | +100 × multiplicador de racha |
| Racha | +0,1 por llegada consecutiva sin perder vida (tope ×2,0) |
| Las 5 bases completas (2 viajeros cada una) | +1000 |
| Presión media baja al completar el nivel (< 30 %) | +300 |

## Vidas y condición de game-over

- 3 vidas.
- Se pierde una vida si:
  1. un vehículo atropella a un viajero en un carril abierto;
  2. un viajero entra en un carril de plasma sin puente;
  3. un carril alcanza el 100 % de presión (revienta, se reabre a la fuerza 2 s y su presión vuelve a 0).
- La racha se reinicia al perder una vida. Con 0 vidas → `onGameOver()`.

## Progresión de niveles

- El nivel se completa cuando cada una de las 5 bases ha recibido 2 viajeros.
- Por nivel:
  - el intervalo entre viajeros baja de 4,0 s a un mínimo de 1,5 s (−0,4 s por nivel);
  - la velocidad de los viajeros sube de 40 a un máximo de 70 px/s (+4 por nivel);
  - la velocidad de los vehículos sube con `min(2.2, 1 + 0.15·(nivel−1))`;
  - el llenado de presión sube un 10 %.

## Estética neón

- La misma distribución visual que un Frogger: bases arriba, 2 carriles de plasma, mediana, 4 carriles de autopista y la salida abajo. Así la referencia es inmediata.
- Cada carril tiene a la izquierda un semáforo neón (círculo verde = abierto, amarillo `#f5ff00` = cortado) y a la derecha una barra vertical de presión que pasa de verde a magenta.
- Los vehículos de un carril cortado se ven al 20 % de opacidad, como hologramas detenidos.
- El puente sobre el plasma es una rejilla amarilla brillante.
- Los viajeros son pequeños rombos blancos con estela. Al llegar, la base suma un "segmento" de luz.
- Un carril reventado lanza un destello magenta y un pequeño temblor del canvas (4 px, 200 ms).

## Categoría y color

- **PUZZLE:** la habilidad clave es la planificación y el reparto de atención, no la puntería ni los reflejos de un avatar. Diversifica la categoría, donde solo existe `caida`.
- **yellow:** es el color del semáforo cortado y del puente, los dos elementos que el jugador activa. No hay ningún PUZZLE amarillo implementado. La sugerencia pendiente `eco` también es PUZZLE/yellow; si se aprueban ambos habría que cambiar uno.

## Riesgos de diseño

| Riesgo | Mitigación |
|---|---|
| Sobrecarga cognitiva con 6 carriles | Solo 2 carriles de plasma; marcadores de "viajero inminente" sobre el semáforo |
| Viajeros que se solapan en la misma columna | Solo aparecen en columnas de bases incompletas y con una separación mínima de 2 celdas en vertical |
| Sensación de "no estoy jugando" si todo va solo | Los viajeros nunca se detienen: si el jugador no actúa, mueren |
| Parecido con `cruce-neon` | El rol y la habilidad son opuestos; solo comparte la ambientación |
