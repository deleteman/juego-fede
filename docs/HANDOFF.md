# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** 2.7e1 Casa en la sim (01042c9). ADR 0004. Solar `data/sites/house.json` (huella 3×2 en (1,4), muros, puerta (2,5) donde está la cocina, chimenea (2,4), etapas cimientos/paredes/tejado con `{wood, hits}`). `world/sites.ts` (stage + progress por solar), `systems/build.ts` (comando `build` con las manos: aporta leña y luego martilla, cada golpe suena). Tras `wallsAfter` los muros entran en `trees.built` → `treeLayers.blocked`. `applySleep` exige la puerta de un solar con `shelter` (`REST_REJECT.noShelter`); `player.slept` lleva `[solar, pobre]`. Guardado v21.

**Siguiente:** 2.7e2 casa en game: render de ruina, obra por etapas y casa en pie, con sombra; botón contextual de levantar (y de dormir solo junto a la puerta); polvo y astillas en cada martillazo. El snapshot aún no lleva la etapa: añadirla (sube `SNAPSHOT_VERSION`). Después, 2.7e3 (ventana y humo) y 2.7f.

**Decisiones vigentes:**
- 2.7 se parte en entregas a–f; la casilla del plan se marca al cerrar la 2.7f.
- Levantar va con las manos (verbo `build` en `farm.tools.hands`). Los muros cortan vista, sonido y luz desde que se terminan las paredes, no desde el tejado.
- El jugador no choca con `blocked` (ni con árboles ni con muros): las colisiones son otra decisión.
- Refugio pobre = solar sin terminar. Sin coste hasta que existan frío, hambre o cansancio que el jugador note.
- La luz que se ve es la de la sim: nada de luces solo visuales en game. Cada luz se identifica por su `lightCause`.
- Los efectos salen de eventos (combat-queue) o del snapshot; game nunca deduce qué pasó.
- Medir draw calls: build con `VITE_DEVTOOLS=1`, `?new=1&seed=7`; `globalThis.__barbecho` da `app.probe.drawCalls`.

**Pendientes conocidos:**
- En game, el menú del atardecer ofrece dormir en cualquier sitio y la sim lo rechaza lejos de la puerta: arreglar en 2.7e2.
- Con el granjero durmiendo en la puerta, el resumen de 30 días (seed 7) pasa de 15 a 37 hordas. Mirar si dormir en la esquina noroeste concentra los zombies.
- La casa es de madera pero el fuego no la quema (fire-tables no conoce los solares).
- Un zombie en llamas que agarra no quema. Nadie deposita esporas (capa del overlay vacía).
- Overlay de campos, llama del zombie y halo sin ver en navegador ni teléfono: ajustar a ojo.
- Baseline de bench vieja (avisos de +95 % a +5.800 %): regrabarla. `bench:alloc` sin combate, tala, fuego ni obra.
- Siguen de antes: labrado sin surcos; la granja atrae demasiados agarrones; petardo sin mecha; riesgo de estación sin hordas; sin orden por y entre zombies.
