# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** 3.2 Física mínima cerrada. 3.2a actuadores (f5fb2ac) y 3.2b cadáveres (cae347e).
- `systems/corpses.ts`: toda muerte de `applyHit` (arma, cuchilla, foso) suma 1 a `world.corpses.pile`; el fuego no deja. Desde `corpses.blockAt` la pila choca (`trees.heaped` + `restoreSolid`, sin rehacer la caché) y desaloja a quien esté encima. En un foso no choca: lo llena hasta `pit.capacity` y lleno se cruza.
- Micelio: `NODE_REASON.corpses`, causa = última muerte de la casilla. La cal y el fuego limpian la pila. Guardado v24, snapshot v17 (byte de cadáveres por casilla).
- `game/render/corpse-view.ts`: sprites provisionales de tres etapas (`render.corpses`), por Y y con sombra.

**Siguiente:** 3.3 UI de colocación y cableado (rejilla, fantasma con chip de coste, conexión por toque, señales visibles, prueba de día). Que muestre también `trap.hit` en el mundo.

**Decisiones vigentes (OK de Fernando):**
- La caída al foso mata y el foso se llena de cadáveres; el jugador no cae al foso ni lo corta la cuchilla hasta que lleguen los humanos.
- Enterrar queda fuera: los cadáveres solo se limpian con cal o fuego.
- El tiempo global no se acelera (día ≈ 6 min reales). Un montón sin limpiar da nodo en una semana: 3×3 a pleno sol con 4/5/6 cadáveres por casilla → día 8,4/5,1/3,8; con 3, nada en 28 días. `corpses.organic` 0,5, tope 3; el test `corpses-zone` lo fija a 7 días.
- La causa de un actuador es su propio `trap.fired`, encadenado al sensor. Señales booleanas con O por puerto; ciclos rechazados al cablear.

**Pendientes conocidos:**
- Sprites de cadáver provisionales: según la revisión de la captura, los montones se leen como pila (3/5), el cadáver suelto no (2/5); la sombra apenas se nota. Falta que Fernando los vea.
- El jugador no tiene aún forma de matar en masa salvo combate; sin 3.3 no se colocan trampas en partida.
- Las pilas bajas no se mueven al rozarlas (regla de lo pasable): pendiente con el sprite definitivo.
- La cuchilla no mira muros (`apartBySite`); revisar con las vallas (3.3b).
- `bench:alloc` «lejos» sale rojo a veces (≈2,6 kB/h en updateFields, sin cambios de código): causa sin medir.
- updateFields sigue +35-40 % sobre la baseline (desde 3.0); regrabar la baseline al cerrar el hito.
- Lo pendiente de 3.0: probar en el teléfono banco, sierra y ondas del silbido. Sin medir el pico del tick con horda; sin pathfinding.
