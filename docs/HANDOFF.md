# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** 2.7e2d Sólidos (8230e4e, dc93708, cd6af2f, 7a9dd95). Chocan muñones, rocas, tronco tirado, muebles y troncos vivos (arbustos no), contra la huella de su base (1/16 de tile) y no contra la casilla. Zombies que resbalan; gritón con olfato fino (`griton.smell` 0.01); render por los pies; no se golpea a través de un muro (`apartBySite`, sim y botón). Hordas en 30 días, seeds 1–10: 73–131, todos los invariantes en verde.

**Siguiente:** 2.7e2e Roce (línea del plan): arbustos, copas y cultivos se mecen al paso del jugador; solo render, desde posición y velocidad del snapshot. Después 2.7e3 (ventana y humo, chimenea en (2,2)) y 2.7f.

**Decisiones vigentes:**
- 2.7 se parte en entregas a–f; la casilla del plan se marca al cerrar la 2.7f.
- La posición de la sim es el punto de los pies. El render dibuja el jugador en (x·16, y·16 − 8) y los zombies con origen arriba a la izquierda en (x·16 − 8, y·16 − 16). Sombra y orden por Y van en y·16.
- Lo sólido: `TreeLayers.solid` (1 todos, 2 solo zombies = puerta) más `TreeLayers.box` (huella x0, y0, x1, y1 en 1/16), consultado con `solidAtSub` en enteros. Muros alzados y puerta ocupan la casilla entera. `BUILT_SOLID` choca, pero no corta vista ni sonido.
- Las huellas salen de los píxeles con `pnpm sites:solids` (packages/tools/src/gen-site-solids.py): `solids` de sites/house.json y `trunkBox` de los árboles. Nunca a mano; regenerar al tocar piezas de `render.json`.
- El jugador barre su paso píxel a píxel, con los pies como segmento de ±`config.footHalfWidth`, y se queda pegado al borde. Los zombies, como un punto, en `collide()` fuera del bucle (presupuesto de inlining de V8).
- `test:sim` corre los seeds 7, 1 y 5. El granjero rodea lo sólido con `tests/sim/route.ts` (por casillas, conservador).
- `bench:alloc` tiene dos escenarios: lejos (≤ 250 B/hora) y al alcance (≤ 384 B de sim por evento; el literal de cada emit se cuenta en quien emite). Calentamiento de 720.000 ticks.
- Todo lo nuevo que se alce toma `ySort`/`ySortFrame` de `render/depth.ts` con base en la última fila opaca. `castFrom` es la fila desde la que se alza. `flat: true` = a ras de suelo.
- Etapas de la casa en `render.json` `sites.house` (0 ruina, 1 cimiento, 2 paredes, 3 en pie); cada etapa conserva lo anterior. Lugares: cocina (7,4), silo (11,6), prensa (11,7), bodega (10,9), buhonero (8,12).
- Capturas: inyectar un guardado en IndexedDB (`barbecho`/`saves`/`current`) con el jugador colocado, mantener una tecla y que un subagente revise. Pruebas a mano: `?backpack=firewood:10` (devTools).

**Pendientes conocidos:**
- Las hordas dependen mucho del reparto inicial de gritones; con 6 al azar no hay garantía de una por estación (hoy pasan los 10 seeds medidos).
- Sin pathfinding: los zombies rodean obstáculos sueltos resbalando, no laberintos. El zombie que choca con la puerta cerrada no deja marca (pilar 4).
- El jugador tiene un solo sprite: mira de frente aunque camine hacia arriba.
- Nada en pantalla muestra lo que pide la acción en curso (la leña que falta para la etapa).
- La cocina usa el sprite de Tiny Town; la mesa del pack lleva frascos de alquimia. Detalles de sombra de la fachada (2.7e2c).
- La casa es de madera, pero el fuego no la quema (fire-tables no conoce los solares).
- Baseline de bench vieja (avisos de +40 % a +4.000 %): regrabarla.
- Siguen de antes: labrado sin surcos; petardo sin mecha; un zombie en llamas que agarra no quema; nadie deposita esporas.
