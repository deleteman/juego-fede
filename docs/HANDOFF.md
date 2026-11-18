# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** 2.7b Noche con tinte y luces radiales (3d1e0d3). El snapshot v10 lleva las fuentes de luz de `fields` (`core/snapshot-lights.ts`, hasta 16, en tiles). `render/shaders/night.ts` es un quad fijo a la cámara que oscurece con el tinte de `sky.ts` y abre círculos con caída suave (smoothstep, sin bandas: Fernando las vio demasiado definidas) y un halo cálido. `render/night-lights.ts` (puro) descarta lo que está fuera de cámara y pone el parpadeo en la CPU. Draw calls de noche cerrada: 11, como antes.

**Siguiente:** 2.7c overlay opcional de los campos (olor, esporas, luz). Luego 2.7d huella de la granja (ventanas que emitan luz vía `addLight` en la sim, humo) y 2.7e efectos diegéticos pendientes (auditar antes cuáles existen).

**Decisiones vigentes:**
- 2.7 se parte en entregas a–e; la casilla del plan se marca al cerrar la 2.7e.
- La luz que se ve es la de la sim: nada de luces solo visuales en game. Una fuente nueva (ventana, farol) se añade en la sim con `addLight` y llega sola al shader.
- `setupUniforms` de Phaser 4.2.1 está tipado como `Function`: los parámetros se tipan a mano en `shaders/night.ts`. Las coordenadas de mundo salen de `gl_FragCoord` + `cam.worldView` + `zoom`.
- Medir draw calls: build con `VITE_DEVTOOLS=1`, `?new=1&seed=7`. En devTools, `globalThis.__barbecho = { game, app }` da `app.probe.drawCalls`. A `?timescale=10` la partida empieza de noche cerrada (tick 0 = 00:00). Para pintar luces sin fuego se envuelve `app.client.latest()` en el probe y se rellena `lights`.
- El snapshot no lleva ids de agente: la interpolación es por fila y salta (sin lerp) si se mueve más de 0,5 tiles entre snapshots.
- La herramienta viaja en el comando; las acciones que no dependen de ella van en botón propio.
- Los efectos salen de eventos (combat-queue) o del snapshot; game nunca deduce qué pasó.

**Pendientes conocidos:**
- El halo de la luz se lee amarillo verdoso sobre la hierba y no naranja (mezcla alfa normal, `glow` 0,5). Ajustarlo en el teléfono; si no basta, probar fusión aditiva para el halo.
- El único emisor de luz es el fuego: no hay linterna, ventanas ni hogueras.
- Sin orden por y entre zombies; sin animación de andar. La sombra de los zombies se lee poco sobre la hierba de noche.
- Medición de draw calls solo headless; falta la fila en el teléfono con el overlay F3.
- Ondas del silbido, sacudida y astillas de la tala: ajustar a ojo en el teléfono.
- El jugador nace en (0,0); `ui.action.whistle` sin uso; la leña no sirve; no hay colisiones.
- Baseline de bench vieja (avisos de +40 % a +5.000 %): regrabarla. `bench:alloc` sin combate ni tala.
- Siguen de antes: labrado sin surcos; la granja atrae demasiados agarrones; petardo sin mecha; riesgo de estación sin hordas; 0 monedas al empezar.
