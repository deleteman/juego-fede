# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** 3.2a Actuadores en el mundo (f5fb2ac). 3.2 sigue abierta: falta 3.2b.
- `systems/damage.ts`: daño por tipo (`hitOutcome`, `applyHit`, `pushFrom`) común a armas y trampas.
- `systems/trap-actuators.ts`: la cuchilla corta a todos los que están a `reachTiles` y los aparta, y el foso abierto mata al zombie que lo pisa (también en el tick en que se abre). El altavoz suena cada `everyTicks` y el aspersor encala su `radius` (`limeArea` en mycelium.ts). Evento `trap.hit` = [actuador, tipo de zombie, tile, HIT].
- Solo sim: en el juego aún no se ve nada salvo la onda del altavoz, y hasta 3.3 no hay forma de colocar trampas.

**Siguiente:** 3.2b Cadáveres. Se trabaja en `world/corpses.ts`: una pila por casilla que dejan las muertes por arma, cuchilla y foso (el fuego no deja). Una pila de `blockAt` o más vuelve sólida la casilla y saca a quien esté encima. Cada pila suma al término `organic` del micelio; la cal y el fuego la limpian. El foso tiene capacidad: lleno, deja de tumbar. Guardado v24. Se da por hecho cuando pase el test «zona de matanza sin limpiar se vuelve nodo en dos estaciones» (28 días, solo micelio y cadáveres; mide antes con un probe el peso por cadáver).

**Decisiones vigentes (OK de Fernando):**
- La caída al foso mata; el foso se llena de cadáveres (3.2b).
- El jugador no cae al foso ni lo corta la cuchilla, hasta que lleguen los humanos.
- Enterrar queda fuera de 3.2: los cadáveres solo se limpian con cal o fuego.
- La causa de un actuador es su propio `trap.fired`, que sigue encadenado al sensor.
- Señales booleanas con O por puerto. Los ciclos se rechazan al cablear. La cuerda da un disparo y se rearma; la batería gasta `draw` por cada tick activo.

**Pendientes conocidos:**
- La cuchilla no mira muros (`apartBySite`): con un alcance de 1,5 apenas importa, pero se revisa cuando haya vallas (3.3b).
- No hay snapshot ni efectos de `trap.hit` en `game`: lo hará la UI de 3.3.
- `bench:alloc` «lejos» sale rojo una de cada tres veces, con y sin 3.2a: unos 2,6 kB/h en updateFields, sin trampas. Causa sin medir.
- updateFields sigue un 35 % por encima de la baseline (viene de 3.0); hay que regrabar la baseline al cerrar el hito.
- Si llega un pulso al temporizador en el mismo tick en que dispara el anterior, el disparo sale con la causa del nuevo.
- Lo pendiente de 3.0: probar en el teléfono el banco, el alcance a la esquina, la sierra y las ondas del silbido.
- Sigue sin medirse el pico del tick con horda. Tampoco hay pathfinding, el fuego no quema la casa y el jugador tiene un solo sprite.
