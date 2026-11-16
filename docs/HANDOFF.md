# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** 2.3 Errantes (cb4b18f): máquina de estados en `systems/zombies.ts` (+ `zombies-sense.ts`), verbo «silbar» (`whistle`), guardado v9, snapshot v4 con agentes, render provisional en `render/agents-view.ts`. Test del hito: un silbido agrupa ≥15 de 20 errantes a <4 tiles en 600 ticks. Bench 0,13 / 1,5 ms; tick 0,155 ms; alloc 197 B/hora. En el teléfono (2026-11-16), con 300 errantes persiguiendo y en corro: tick 0,7–1,2 ms, render 3,2 ms, 60 fps, 5 draw calls, 0 snapshots saltados.

**Siguiente:** 2.4 Gritón y hordas emergentes: el Gritón emite con `emitSound` desde su sistema y el rebaño ya existe (`ZSTATE.herd`); falta la regla de horda y el invariante «al menos una horda por estación».

**Decisiones vigentes:**
- Prioridad de sentidos: ver > oír > oler > rebaño; caduca a `memoryTicks`. El rebaño copia `memT` del vecino (no lo refresca), así que se disuelve solo. Solo se unen al rebaño los que derivan, y solo copian a quien investiga o persigue (no a otro del rebaño).
- «Micelio» = gradiente del campo de esporas hasta la 2.5; los nodos de la 2.5 deberían emitir esporas para atraer sin tocar los zombies.
- Coordenadas: x en tiles con el jugador en `x·TILE + TILE/2`; la siembra usa tiles enteros con la misma convención.
- Crónica agregada: un evento por grupo y tick (`zombies.heard` con `cause` = el evento del pulso; `sighted`, `smelled` y `herded` sin causa).
- `TEST_CONTENT` no siembra zombies; cada test los pone con `worldWith({ zombies: [[x, y]] })`.
- La tabla de agentes es canónica (fila liberada a cero, pila de huecos restaurada): `toEqual` tras cargar.
- La rejilla de vecinos y los scratch viven en `zombieScratch(t)` (WeakMap), fuera del guardado.

**Pendientes conocidos:**
- Zombies sin colisión con muros (el jugador tampoco la tiene), sin daño ni combate (2.6). El snapshot no lleva ids: sin interpolación por agente (2.7).
- De noche el botón propone refugiarse, no silbar; silbar de noche no tiene botón.
- `zombies.herded` y `sighted` pueden salir casi cada tick cerca del jugador: la Crónica del día puede necesitar agruparlos.
- Sigue de 2.2: niebla, persianas, sal, agua y nieve en los campos; «a el buhonero»; el calor no acelera la pudrición; sprites de la patata; los almacenes no bloquean; el menú del atardecer no pausa; los menús asignan a 10 Hz.
- Al cerrar el hito 2: si esperar la cosecha sigue vacío, proponer un verbo de «dejar pasar el tiempo» (sentarse en el porche).
