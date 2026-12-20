# Game design — ANILLOS

> **Id:** `anillos`
> **Categoría:** ARCADE · **Color:** cyan
> **Fecha:** 2026-12-19
> **Estado:** Borrador (propuesta game-jam)

---

## Tema y cómo se interpreta

**Tema:** "Frogger neón: cruza autopistas de luz y ríos de plasma hasta ocupar 5 bases".

**Interpretación (cambio geométrico):** el cruce no va de abajo arriba, sino **de fuera hacia dentro**. Una sonda de luz parte de la órbita exterior de un reactor y salta hacia el núcleo atravesando anillos concéntricos que giran:

- 3 **anillos de tráfico** (las "autopistas de luz"), recorridos por pulsos que hay que esquivar.
- 1 anillo seguro.
- 2 **anillos de plasma** (los "ríos"), donde solo se sobrevive encima de arcos sólidos que rotan.
- El anillo de atraque, con **5 puertos** (las bases) repartidos a 72° alrededor del núcleo.

La regla es la del Frogger, pero el espacio circular obliga a leer velocidades angulares. Además, los anillos interiores son más cortos y giran más rápido en apariencia.

## Pitch de una línea

Salta hacia el núcleo de un reactor neón atravesando anillos de pulsos y arcos de plasma que giran en sentidos opuestos hasta acoplar 5 sondas.

## Mecánica central: qué hace el jugador cada segundo

- Observa el hueco angular del anillo siguiente.
- Salta **hacia dentro** (↑) o **hacia fuera** (↓) un anillo.
- Se desplaza **a lo largo del anillo** (← →) un arco de 24 px.
- Sobre un arco de plasma, gira con él y tiene que corregir para alinearse con un puerto libre.

## Controles

| Acción | Teclas |
|---|---|
| Saltar hacia el núcleo | `ArrowUp` o `W` |
| Saltar hacia fuera | `ArrowDown` o `S` |
| Desplazarse en sentido horario | `ArrowLeft` o `A` |
| Desplazarse en sentido antihorario | `ArrowRight` o `D` |

- La sonda empieza a las 6 en punto (abajo). En esa zona, ↑ va hacia arriba en pantalla y ←/→ van hacia la izquierda/derecha en pantalla, así que los controles se sienten naturales.
- Se muestra una flecha circular tenue alrededor de la sonda que indica el sentido de cada tecla.
- `preventDefault()` en las cuatro flechas. Se ignora `e.repeat` y hay 100 ms de enfriamiento.

## Puntuación

| Evento | Puntos |
|---|---|
| Alcanzar un anillo nuevo en este intento | +10 |
| Acoplar en un puerto libre | +50 + 10 por segundo entero restante |
| Acoplar los 5 puertos (nivel completado) | +1000 |

## Vidas y condición de game-over

- 3 vidas.
- Se pierde una vida si:
  1. un pulso toca a la sonda;
  2. la sonda está en un anillo de plasma fuera de un arco sólido;
  3. salta al anillo de atraque fuera de un puerto o a un puerto ocupado;
  4. se agota el tiempo.
- Animación de 700 ms, reaparición en la órbita exterior a las 6 en punto, y `onGameOver()` con 0 vidas.

## Progresión de niveles

- Sube al acoplar los 5 puertos.
- Velocidades angulares × `min(2.2, 1 + 0.15·(nivel − 1))`.
- Tiempo por sonda `max(20, 32 − 2·nivel)` segundos.
- Desde el nivel 3, el anillo de tráfico central **invierte su sentido** cada 6 s, con 1 s de aviso (parpadeo).
- Desde el nivel 5, los arcos de plasma pierden un 15 % de longitud.

## Estética neón

- Fondo `#0a0a18` con un núcleo central pulsante cian `#00f5ff` y un degradado radial.
- Anillos de tráfico: pista oscura con borde cian fino y pulsos como arcos gruesos amarillos `#f5ff00` con halo.
- Anillos de plasma: banda violeta `#2a004a` con ruido animado y arcos sólidos verdes `#00ff88`.
- Puertos: 5 hendiduras cian que se iluminan del todo al quedar ocupadas.
- Sonda: círculo blanco con halo cian y estela corta al saltar.
- Barra de tiempo como arco que rodea el canvas por fuera del anillo exterior.

## Categoría y color

- **ARCADE:** reflejos y timing con puntuación acumulativa.
- **cyan:** el reactor y los anillos son cian por naturaleza. Es el mismo par ARCADE/cyan que `bloque-buster`, pero la mecánica no se parece en nada. Si el usuario prefiere no repetir el par, la alternativa es `yellow`.

## Riesgos de diseño

| Riesgo | Mitigación |
|---|---|
| Controles ←/→ contraintuitivos en la mitad superior del círculo | Inicio a las 6 en punto, flecha circular de ayuda y puertos distribuidos de forma que la ruta natural queda en la mitad inferior |
| Anillos interiores demasiado estrechos | El paso lateral es de 24 px de arco (Δθ = 24 / r), no un ángulo fijo |
| Mareo por demasiada rotación | Cámara fija; solo giran los anillos |
| Colisiones angulares con errores de envoltura (0 / 2π) | Normalizar los ángulos a [−π, π) antes de comparar |
| Parecido excesivo con `cruce-neon` | Comparten la regla, pero la lectura espacial y el ritmo son distintos; si se aprueban ambos, conviene espaciarlos en el roadmap |
