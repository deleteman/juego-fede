# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** 2.7a Agentes con pool y sombra de silueta (1f0996e). `render/agents-view.ts`: pool de `MAX_AGENT_VIEWS` imágenes de la hoja (cuerpo teñido por estado, cabeza del gritón sin teñir, sombra por postura con `spriteShadowKey`); solo las estrellitas del aturdido siguen en un `Graphics`. Sprites en `render/agent-sprites.ts` (blanco/grises Z X V para teñir), refs en `render.json` → `zombie.*`. Estado → aspecto e interpolación, puros en `render/agent-look.ts`; el cliente da `previous()` y `RenderFrame.alpha`. Medido headless: 306 agentes en pantalla → 11 draw calls (antes 13); 506 → 11. Tabla en `docs/PERF-BUDGETS.md`.

**Siguiente:** 2.7b Noche con tinte y luces radiales (shader solo en `render/shaders`; hoy el tinte es una capa de `sky.ts`). Luego 2.7c overlay de campos, 2.7d huella de la granja (ventanas, humo), 2.7e efectos diegéticos pendientes (auditar antes cuáles existen).

**Decisiones vigentes:**
- 2.7 se parte en entregas a–e; la casilla del plan se marca al cerrar la 2.7e.
- Medir draw calls: build con `VITE_DEVTOOLS=1`, `?new=1&seed=7&zombies=300`, y en devTools `globalThis.__barbecho = { game, app }` da cámara y `app.probe.drawCalls` a los probes (script en el scratchpad, cámara alejada al mapa entero).
- El snapshot no lleva ids de agente: la interpolación es por fila y salta (sin lerp) si se mueve más de 0,5 tiles entre snapshots.
- La herramienta viaja en el comando; las acciones que no dependen de ella van en botón propio.
- Los efectos salen de eventos (combat-queue) o del snapshot; game nunca deduce qué pasó.

**Pendientes conocidos:**
- Sin orden por y entre zombies (todos a la misma profundidad); sin animación de andar. La sombra de los zombies se lee poco sobre la hierba oscura de noche: revisar en el teléfono.
- Medición de draw calls solo headless; falta la fila en el teléfono con el overlay F3.
- Ondas del silbido, sacudida y astillas de la tala: ajustar a ojo en el teléfono.
- El jugador nace en (0,0); `ui.action.whistle` sin uso; la leña no sirve; no hay colisiones.
- Baseline de bench vieja (avisos de +40 % a +4.000 %): regrabarla. `bench:alloc` sin combate ni tala.
- Siguen de antes: labrado sin surcos; la granja atrae demasiados agarrones; petardo sin mecha; riesgo de estación sin hordas; 0 monedas al empezar.
