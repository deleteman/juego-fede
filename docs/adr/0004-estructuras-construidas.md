# 0004 — Estructuras construidas: solar fijo en content, etapa en el estado

Fecha: 2026-11-19 · Estado: aceptada

## Contexto

La huella del hogar (ventana encendida, humo) necesita una casa real, y descansar necesita un refugio. Hasta ahora las estructuras (árboles) vienen estampadas en el mapa y lo único mutable son los golpes de hacha (`trees.chopped`), de los que se derivan `blocked`, la sombra y lo despejado. La casa tiene que poder estar en ruina, en obra o terminada, con muros que cortan la vista y el sonido, sin romper el determinismo ni el guardado.

## Decisión

Cada estructura construible es un **solar** fijo en `data/sites/<id>.json` (huella, muros, puerta, chimenea, etapas con leña y golpes, si da refugio y tras qué etapa se alzan los muros). El World guarda por solar solo `stage` (etapas terminadas) y `progress` (golpes dentro de la etapa en curso). Los muros alzados se derivan de content + `stage`: viven en `trees.built` (derivado, no se guarda) y entran en el mismo `blocked` vivo que leen la línea de visión, el sonido, la luz y los zombies, que se rehace al cambiar de etapa.

El verbo es `build` («levantar»), con las manos y a alcance de la huella: mientras falte leña de la etapa, cada golpe aporta una unidad de la mochila; después, cada golpe es un martillazo. Todos suenan en el campo de sonido.

## Alternativas descartadas

- Estampar la casa en el mapa de Tiled como los árboles: el mapa no puede cambiar en partida, y la ruina y la casa serían dos mapas.
- Guardar los muros por tile en el estado: duplica lo que ya dice content y obliga a migrar si cambia la forma de la casa.
- Una capa de muros aparte de `treeLayers`: cada lector de `blocked` (visión, sonido, luz, zombies) tendría que combinar dos capas.

## Consecuencias

- Cambiar la huella de un solar en content cambia la casa de las partidas guardadas sin migración. Solo `stage` y `progress` suben la versión del guardado.
- `Trees` pasa a ser «capas vivas del terreno»: árboles talados y muros alzados. Si llegan más estructuras (cobertizos, muros sueltos), entran por el mismo camino.
- El jugador todavía no choca con `blocked` (tampoco con los árboles): los muros cortan vista, sonido y luz, pero no el paso. Las colisiones son una decisión aparte.
- Dormir exige estar junto a la puerta de un solar con `shelter`. Si el solar no está terminado, es un refugio pobre. Hoy no tiene ningún coste, porque ningún sistema que el jugador note lo haría pagar.
