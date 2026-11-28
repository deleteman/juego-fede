# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** 3.1 Grafo de componentes (d7b7779), con el ADR 0005.
- Doce componentes en `data/components`: placa de presión, cable trampa, fotocélula, temporizador, placas Arduino Y/O/NO (a petición de Fernando, para no combinar siempre con O), foso, cuchilla, altavoz, aspersor de cal y batería.
- `updateTraps` (`systems/traps.ts`) va tras hearth y antes de fields. Comandos en `trap-commands.ts`; tabla en `world/traps.ts`; lo derivado en `world/traps-graph.ts`. Guardado v23.
- Solo sim: no hay snapshot ni UI todavía, así que en el juego no se ve nada.

**Siguiente:** 3.2 Física mínima. Conectar los `trap.fired` con el mundo: caída al foso, daño de la cuchilla, el altavoz emite al campo de sonido con `emitSound` (la onda sale sola), y la cal baja la esporulación. Además, daño por tipo, empuje y cadáveres que se apilan.

**Decisiones vigentes:**
- Señales booleanas; varias entradas en un puerto se combinan con O. Las placas Y y NO están para lo demás.
- Los ciclos se rechazan al cablear. Cerrojo y alternador serán componentes con memoria propia.
- Energía. La cuerda (placa, cable trampa, foso, cuchilla) da un disparo y luego hay que rearmar. La batería se gasta en lo eléctrico, que consume `draw` por cada tick con la salida a 1 (el aspersor y el altavoz, mientras actúan).
- Temporizador: si tiene la entrada cableada, retrasa el flanco `delay` ticks; si no, late cada `period`. Al recibir cable empieza a contar de cero.
- Causa: cada nodo hereda la causa más reciente de sus entradas activas (el id mayor). Las causas vienen de `trap.sensed`, o de `trap.placed` en lo que late solo.
- Sensores: pisa cualquier agente (el jugador y los zombies, por casilla). La fotocélula lee la luz del campo del tick anterior, así que un foco encendido la apaga.
- Por ahora colocar no cuesta nada: el coste llega con la UI de 3.3. Para desbloquear las placas Arduino (encontrarlas en una ruina) hacen falta ruinas con botín.

**Pendientes conocidos:**
- Los actuadores solo cambian su estado y emiten su evento: el foso no tira a nadie y el altavoz no suena en el campo de sonido (es 3.2).
- No hay snapshot del grafo: la UI de 3.3 lo necesitará (estado, cables y señal activa).
- Si un pulso nuevo llega al temporizador justo en el tick en que dispara el anterior, el disparo sale con la causa del nuevo.
- `bench:alloc` dio rojo una vez de cinco (2.635 B/h, «lejos») y luego tres verdes. Sin traps en ese escenario; parece ruido del muestreo, sin medir la causa.
- updateFields sigue +31 % frente a la baseline (viene de 3.0); hay que regrabar la baseline al cerrar el hito.
- Lo que sigue de 3.0: probar el banco en el teléfono, el alcance a la esquina de los lugares, la sierra del sprite y las ondas de adorno del silbido.
- Siguen igual que tras 2.8: el pico del tick con horda sin medir, sin pathfinding, el fuego no quema la casa y el jugador tiene un solo sprite.
