# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** 2.7c Zombies que se prenden al pisar el fuego (bd487ff). `systems/zombie-burn.ts` (tras fire, antes de fields): se prende quien pisa una casilla ardiendo, sigue con su máquina de estados, lleva luz propia y puede prender lo que pisa (`fire.carried` si abre un incendio nuevo); se consume a los `burnTicks` o la lluvia lo apaga. Content en `fire.zombie`. Guardado v20 (`burn`, `burnC` por zombie), snapshot v11 (`AGENT_FLAG.burning`). Game: llama de la hoja del fuego sobre el sprite y efectos en `combat-fx` (CFX.ignited/burned/doused).

**Siguiente:** 2.7d overlay opcional de los campos (olor, esporas, luz). Plan ya hablado: snapshot con las rejillas 16×16 en Float32 crudos (`snapshot-fields.ts`), `render/fields-overlay.ts` con una CanvasTexture 16×16 escalada al mapa y filtro lineal, color por campo, normalizada al máximo visible (el máximo crudo en la línea del F3); solo con el overlay de debug abierto, F4 o tocar el texto del debug cicla apagado → olor → esporas → luz. Sin pulsos de sonido. Luego 2.7e huella de la granja (ventanas con `addLight`, humo) y 2.7f efectos diegéticos pendientes (auditar antes).

**Decisiones vigentes:**
- 2.7 se parte en entregas a–f; la casilla del plan se marca al cerrar la 2.7f.
- La luz que se ve es la de la sim: nada de luces solo visuales en game. Una fuente nueva se añade con `addLight` y llega sola al shader. Cada luz se identifica por su `lightCause` (evento único): el zombie en llamas usa su `zombie.ignited`, el incendio su `episode`.
- Los zombies en llamas no huyen (son clima). Sus eventos van uno por zombie, no agrupados por tick.
- `setupUniforms` de Phaser 4.2.1 está tipado como `Function`: los parámetros se tipan a mano en `shaders/night.ts`.
- Medir draw calls: build con `VITE_DEVTOOLS=1`, `?new=1&seed=7`; `globalThis.__barbecho = { game, app }` da `app.probe.drawCalls`. A `?timescale=10` la partida empieza de noche cerrada.
- El snapshot no lleva ids de agente: la interpolación es por fila y salta si se mueve más de 0,5 tiles entre snapshots.
- Los efectos salen de eventos (combat-queue) o del snapshot; game nunca deduce qué pasó.

**Pendientes conocidos:**
- Un zombie en llamas que agarra al jugador no lo quema. Los que arden no echan chispas ni humo continuos (solo la llama y la luz).
- La llama del zombie y los efectos nuevos no se han visto en el navegador ni en el teléfono: ajustar a ojo (altura de la llama, tinte, tamaño del puff).
- El halo de la luz se lee amarillo verdoso sobre la hierba (alfa normal, `glow` 0,5); probar fusión aditiva si no basta.
- Sin orden por y entre zombies; sin animación de andar. Sombra de zombies poco legible de noche.
- Medición de draw calls solo headless; falta la fila en el teléfono con el overlay F3.
- El jugador nace en (0,0) con 0 monedas: para probar el fuego hay que vender algo y comprar cerillas al buhonero (4,4).
- Baseline de bench vieja (avisos de +35 % a +4.500 %): regrabarla. `bench:alloc` sin combate, tala ni fuego.
- Siguen de antes: labrado sin surcos; la granja atrae demasiados agarrones; petardo sin mecha; riesgo de estación sin hordas.
