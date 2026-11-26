# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** 2.8 Cierre en teléfono. `zombies.diverted` (d38d5c2): el errante que iba tras el estímulo de una horda ya avisada (memC ≤ lastHorde) y oye otro ruido cuenta como desvío con el ruido como causa («N errantes dejan la horda y van tras el ruido»); Fernando lo vio en el teléfono con el petardo. Informe de rendimiento con desglose World/UI/resto y subidas a GPU (f1eb105). Descarte por cámara de troncos y zombies en `render/cull.ts` (44a360b): render p95 en el teléfono 11.6 → 8.1 ms. Baseline de bench regrabada.

**Siguiente:** 2.8b Apuntado táctil (línea del plan, feedback de Fernando): con el hacha cuesta apuntar a un árbol; que el verbo se enganche a lo más cercano en la dirección en que mira, que el enganche dure mientras siga a su alcance y que se vea en el mundo. Empieza leyendo `app.aim` y el `target` de `scenes/world.ts` y cómo la sim elige objetivo (`combat.aimTiles`). Después, 3.1.

**Decisiones vigentes:**
- Render p95 8.1 ms se da por dentro de presupuesto (decidido por Fernando en 2.8): la diferencia con 8 es menor que el ruido entre mediciones.
- Lo fijo se descarta por trozos de 8×8 tiles y solo al cambiar de trozo; lo que se mueve, por frame, con 2 tiles de margen (`cull.ts`). Todo pool o vista nueva con cientos de objetos repartidos por el mapa debe pasar por ahí.
- La baseline de bench vive en `.bench/last.json` (sin versionar); al cerrar hito, `pnpm bench:baseline` y fila en `PERF-BUDGETS.md` «Baselines de portátil».
- `windDir` es de dónde sopla. La posición de la sim es el punto de los pies; el render dibuja jugador y zombies desde ahí (ver `render/depth.ts`).
- Lo sólido: `TreeLayers.solid` + `TreeLayers.box`, con `solidAtSub`; huellas con `pnpm sites:solids`, nunca a mano.
- `test:sim` corre los seeds 7, 1 y 5. `bench:alloc`: lejos ≤ 250 B/hora, al alcance ≤ 384 B por evento.
- Capturas: inyectar un guardado en IndexedDB (`barbecho`/`saves`/`current`) y que un subagente las revise. Medir render headless con `Emulation.setCPUThrottlingRate` 8 por CDP: sin freno, el reloj no distingue 0.1 ms.

**Pendientes conocidos:**
- Tick p95 con horda: 11.9 ms en una medición y 5.6 en la siguiente (presupuesto 10). Pico intermitente sin medir.
- Candidato de render si vuelve a hacer falta: las 8 capas de tilemap (~20 % de World headless).
- El charco de luz bajo la ventana es tan ancho como la casa y con borde en escalones. La casa en la esquina (0,0): la cámara corta tejado y humo desde el porche; el humo se pierde contra el borde con viento del sur o del este.
- Sin pathfinding: los zombies se agolpan ante ventana y puerta. El que choca con la puerta no deja marca. El fuego no quema la casa.
- El jugador tiene un solo sprite. Nada muestra la leña que falta. Roce: solo el jugador; las sombras no se inclinan.
- Siguen de antes: labrado sin surcos; petardo sin mecha; un zombie en llamas que agarra no quema; nadie deposita esporas.
