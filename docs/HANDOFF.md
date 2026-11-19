# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** 2.7d Overlay de debug de los campos (fbf7272). Snapshot v12 con `core/snapshot-fields.ts` (olor, esporas, luz en Float32 crudos, tope 256 celdas = 16×16); `SnapshotFrame` movido a `core/snapshot-frame.ts`. Game: `render/fields-overlay.ts` (CanvasTexture 16×16 escalada, filtro lineal, profundidad 11 sobre la noche) y `render/fields-read.ts` (color, normalización al máximo, línea del debug). Con F3 abierto: F4 o tocar el texto del debug cicla apagado → olor → esporas → luz; estado en `app.fieldsOverlay`. writeSnapshot 0,031 → 0,035 ms.

**Siguiente:** 2.7e1 casa en la sim (ver `docs/plan.md`, bajo 2.7): empezar por el ADR de estructuras construidas y medir en el mapa real dónde cabe el solar 3×2 (propuesta: junto a la cocina en (2,5), con la cocina dentro de la casa). Después 2.7e2 (casa en game) y 2.7e3 (ventana y humo del hogar). Luego 2.7f efectos diegéticos pendientes (labrar, regar, sembrar, cosechar, silbar, lluvia, grito; auditar antes qué falta).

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
- Nadie deposita esporas todavía: esa capa del overlay sale siempre vacía. La de luz solo tiene algo de noche y con fuego.
- El overlay de campos, la llama del zombie y sus efectos no se han visto en el navegador ni en el teléfono: ajustar a ojo (colores y opacidad del overlay; altura de la llama, tinte, tamaño del puff).
- El halo de la luz se lee amarillo verdoso sobre la hierba (alfa normal, `glow` 0,5); probar fusión aditiva si no basta.
- Sin orden por y entre zombies; sin animación de andar. Sombra de zombies poco legible de noche.
- Medición de draw calls solo headless; falta la fila en el teléfono con el overlay F3.
- El jugador nace en (0,0) con 0 monedas: para probar el fuego hay que vender algo y comprar cerillas al buhonero (4,4).
- Baseline de bench vieja (avisos de +35 % a +4.500 %): regrabarla. `bench:alloc` sin combate, tala ni fuego.
- La herida del agarrón apenas se nota y la exposición a esporas ni se ve ni afecta: no valen como consecuencia de nada hasta que se noten en el mundo.
- Siguen de antes: labrado sin surcos; la granja atrae demasiados agarrones; petardo sin mecha; riesgo de estación sin hordas.
