# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** 2.7e2c Profundidad por Y (49b9294, 93de96d, 6bd27d1). `render/depth.ts`: capas fijas (suelo 0, sombras 0.9, objetivo 2.2, fx 2.5, copas y tejados 3, cielo 10) y franja [1, 1.8) ordenada por la base: la última fila opaca del dibujo (`opaqueBottom` en `sheet.ts`), y en los solares la más baja de cada objeto (`siteSortBases`). Jugador y zombies por los pies en cada frame; troncos del mapa como sprites por tile (capa `objects` oculta, solo datos); lugares por su fila; piezas de solar por `riseRow` (la fila de su sombra). Draw calls seed 7: 12 → 9.

**Siguiente:** 2.7e2d Sólidos (línea del plan): ruina, escombros y troncos de árbol chocan. Después 2.7e2e Roce, 2.7e3 (ventana y humo, chimenea en (2,2)) y 2.7f.

**Decisiones vigentes:**
- 2.7 se parte en entregas a–f; la casilla del plan se marca al cerrar la 2.7f.
- Todo lo nuevo que se alce sobre el suelo toma `ySort(base px)` o `ySortFrame(px de arriba, frame)` de `render/depth.ts` (base = última fila opaca); nunca una capa fija entre 1 y 2.
- `castFrom` es la fila desde la que se alza una pieza, para la sombra y para el orden. Un objeto de varias filas (roca, cama, mueble) lleva la de abajo en todas sus piezas; los muros laterales no (cada tile en su fila). Sin `castFrom`: wall e inner desde su fila, shell y roof desde la base de los muros (y 8).
- Piezas que se solapan (misma capa y fila de alzado) son un objeto aunque cambie el pack: la puerta va con la fachada. `flat: true` en render.json = a ras de suelo con el fundido de su capa, fuera del orden por Y.
- Ya no hay capa `roof` en la ruina ni en el cimiento: el tejado solo existe en la casa en pie.
- Etapas de la casa en `render.json` `sites.house` (0 ruina, 1 cimiento, 2 paredes sin tejado, 3 casa de muestra). Cada etapa conserva lo que ya estaba en pie.
- Lugares: cocina dentro (7,4); silo (11,6), prensa (11,7), bodega (10,9), buhonero (8,12). Parcela del granjero scripteado (12,10).
- Decidido con Fernando: los árboles chocan (troncos vivos), los arbustos no (se atraviesan con roce, 2.7e2e). Hoy solo choca `trees.built`: 1 muro (todos), 2 puerta cerrada con la casa en pie (solo zombies; corta vista y sonido). Pruebas: `?backpack=firewood:10,potato:3` (devTools).
- Un objeto bajo que se puede pisar tapa entero al que se mete dentro: por eso lo sólido debe chocar; ningún orden por Y lo arregla.
- Comprobar el orden con datos: cargar un guardado en IndexedDB (`barbecho`/`saves`/`current`) y listar `scene.player` y los hijos que se solapan con su profundidad (`page.evaluate` con un string: tsx mete `__name` en las funciones). Medir draw calls: build con `VITE_DEVTOOLS=1`, `globalThis.__barbecho.app.probe.drawCalls`.

**Pendientes conocidos:**
- Hordas: 30 días seed 7 dan 85 (antes 39); todas de gritones y dependen de la ruta del guion (25 a 117 según la parcela).
- Sin pathfinding: un zombie que persigue al jugador dentro de casa rebota contra el muro. El zombie que choca con la puerta cerrada no deja marca (pilar 4): proponer golpe y polvo en 2.7e2d.
- Nada en pantalla muestra lo que pide la acción en curso (p. ej. la leña que falta para la etapa); falta una indicación diegética junto al verbo.
- La cocina usa el sprite de Tiny Town dentro de un interior de Craftpix; la mesa del pack lleva frascos de alquimia.
- Sombra del muro del fondo medio tile de más a la derecha; patio oscuro bajo la sombra de la fachada; asoma una franja de hierba en la fila alta derecha de la plataforma de piedra de la puerta.
- La casa es de madera pero el fuego no la quema (fire-tables no conoce los solares).
- Baseline de bench vieja (avisos de +40 % a +4.000 %): regrabarla. `bench:alloc` sin combate, tala, fuego ni obra.
- Siguen de antes: labrado sin surcos; la granja atrae demasiados agarrones; petardo sin mecha; un zombie en llamas que agarra no quema; nadie deposita esporas.
