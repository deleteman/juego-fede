# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** 2.7e2b Casa de verdad (a1239b3, f5b7df9, 3d8938b, 6cc5352, d1f8b5b). Muros 8×8 en x 1–8, y 1–8, interior 6×4 (x 2–7, y 4–7), puerta (6,8), cama (3,5); huella 10×11 en (0,0) con tejado y patio. Jugador y zombies chocan con los muros alzados (`trees.built`); al alzarse, quien está encima sale a la casilla libre más cercana. Se duerme junto a la cama. Snapshot v14 con `sites.inside`: dentro, tejado y fachada (capas `roof`, `shell`) se desvanecen y aparece `inner` (muros interiores y muebles). Ruina con piezas rotas propias (`craftpix-ruin`, generadas por `packages/tools/src/gen-ruin-tiles.py`).

**Siguiente:** 2.7e2c Profundidad por Y (línea del plan): ordenar por la Y de la base todo lo que se alza, con copas y tejados tapando. Después, 2.7e3 (ventana y humo) y 2.7f.

**Decisiones vigentes:**
- 2.7 se parte en entregas a–f; la casilla del plan se marca al cerrar la 2.7f.
- Etapas de la casa en `render.json` `sites.house` (0 ruina, 1 cimiento, 2 paredes sin tejado con fachada y cornisa, 3 la casa de muestra del pack). Cada etapa conserva lo que ya estaba en pie. Las piezas admiten `w`/`h` (repetición) y `castFrom` (fila de la sombra); los muros sueltos proyectan desde su base, la casa con tejado desde la fila y 8.
- La fila alta de la fachada en ruina va en la capa `roof` para tapar al que está detrás: parche hasta 2.7e2c.
- Lugares: cocina dentro (7,4); silo (11,6), prensa (11,7), bodega (10,9), buhonero (8,12). Parcela del granjero scripteado (12,10).
- La chimenea de la sim y la del dibujo están en (2,2); el humo de 2.7e3 sale de ahí.
- Los árboles no chocan; solo los muros de los solares.
- Medir draw calls: build con `VITE_DEVTOOLS=1`, `?new=1&seed=7`; `globalThis.__barbecho` da `app.probe.drawCalls`. Para capturas por etapa: generar guardados con `createWorld` + `serialize` y meterlos en IndexedDB (`barbecho`/`saves`/`current`) antes de cargar `/?seed=7`.

**Pendientes conocidos:**
- Hordas: 30 días seed 7 dan 85 (antes 39). Todas vienen de gritos de gritón y dependen de la ruta del guion: según la parcela, de 25 (rompe «una por estación») a 117.
- Sin pathfinding: un zombie que persigue al jugador dentro de casa rebota contra el muro y solo entra si da con la puerta.
- Nada en pantalla muestra lo que pide la acción en curso (p. ej. cuánta leña falta para la etapa de la casa); el aviso de rechazo no basta. Falta una indicación contextual junto al verbo, a ser posible diegética (pilar 4).
- La cocina usa el sprite de Tiny Town dentro de un interior de Craftpix; la mesa del pack lleva frascos de alquimia.
- La sombra del muro del fondo sobresale medio tile a la derecha; el patio queda oscuro bajo la sombra de la fachada.
- La casa es de madera pero el fuego no la quema (fire-tables no conoce los solares).
- Baseline de bench vieja (avisos de +40 % a +4.000 %): regrabarla. `bench:alloc` sin combate, tala, fuego ni obra.
- Siguen de antes: labrado sin surcos; la granja atrae demasiados agarrones; petardo sin mecha; un zombie en llamas que agarra no quema; nadie deposita esporas.
