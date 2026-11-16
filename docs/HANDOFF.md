# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** 2.4 Gritón y hordas emergentes (25c78aa): `systems/griton.ts` (grita al perseguir, cada `cooldownTicks`), `systems/horde.ts` (regla de horda por causa compartida), `memC`/`timer` en `AgentTable`, guardado v10, invariante «≥1 horda por estación» en `tests/sim/invariants.ts`, cabeza pálida del Gritón en `agents-view.ts`. Test del hito en `griton.test.ts`. Tick 0,271 ms con 306 agentes; alloc 195 B/hora.

**Siguiente:** 2.5 Micelio: esporulación por casilla (humedad, sombra, compost, cadáveres), nodos que emiten esporas al saturar, cal y fuego; hecho cuando pasa el invariante de esporulación del primer verano con `farmer` y un incendio quema trigo en la Crónica.

**Decisiones vigentes:**
- La horda no es entidad: es ≥ `horde.minAgents` zombies que no derivan con el mismo `memC` (id + 1 del evento estímulo; 0 = sin causa). La vista y el olfato conservan `memC`, el sonido lo fija, el rebaño lo copia y la deriva lo borra.
- `lastHorde` (id + 1) avisa cada estímulo una vez; un estímulo más viejo que el último avisado ya no puede ser horda (aceptado).
- Gritón = misma máquina que el Errante (`zombies.ts` itera todos los kinds); solo grita por la vista. `timer` = tick + 1 del último grito.
- `zombies.screamed` sale sin causa (la vista no deja un evento por agente); la cadena visible es horda ← grito.
- La siembra saca a los gritones después de los errantes en la misma secuencia: añadir gritones no mueve a los errantes.
- Prioridad de sentidos y rebaño como en la 2.3; el «micelio» sigue siendo el gradiente de esporas hasta que los nodos de la 2.5 emitan esporas.
- `TEST_CONTENT` no siembra zombies ni gritones; los tests usan `worldWith({ zombies, gritones })`.

**Pendientes conocidos:**
- Ruido: 56 días con seed 7 dan 1.727 gritos y 137 hordas. Con el jugador quieto en la granja y sin combate, la masa se le queda encima y cada grito vuelve a etiquetar el mismo corro como horda nueva. Propuesta sin hacer: no contar como horda nueva un grupo cuya mayoría ya estaba en una horda avisada.
- `zombies.horde` no dice en el texto qué la causó (las plantillas no ven el evento causa); la causa está en el evento.
- La baseline de `tick.bench.ts` es anterior a los zombies (aviso de +3064 %): conviene regrabarla.
- Sigue de 2.3: sin colisión con muros ni combate (2.6); snapshot sin ids (2.7); `sighted`/`herded` casi cada tick cerca del jugador; silbar de noche no tiene botón.
- Sigue de 2.2: niebla, persianas, sal, agua y nieve en los campos; el calor no acelera la pudrición; los menús asignan a 10 Hz.
- Al cerrar el hito 2: si esperar la cosecha sigue vacío, proponer un verbo de «dejar pasar el tiempo».
