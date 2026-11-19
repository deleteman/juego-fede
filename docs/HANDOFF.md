# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** 2.7e2 Casa en game (83d5f9c). Piezas por etapa en `render.json` `sites` (tileset craftpix-home, `docs/tilesets/craftpix-home.md`), montaje puro en `render/house-layout.ts`, pool en `render/house-view.ts`; sombra desde la fila de delante de los muros; temblor, polvo y astillas por golpe (`CFX.hammered`/`raised`). Snapshot v13 con `sites` (etapa y progreso). Botón contextual «levantar»; el menú del atardecer solo ofrece dormir junto a la puerta. Huella de la casa 5×4 en (0,3) para cubrir el zócalo dibujado; cocina (2,7), bodega (5,6), buhonero (6,4), arbusto del mapa en (0,8).

**Siguiente:** 2.7e2b casa de verdad (línea del plan): Fernando rechazó la casa 3×2 y la ruina por pequeñas y básicas. Aprobado: muros 8×6 con interior 6×4 visible, tejado que se desvanece al entrar, colisión del jugador con muros de solares, dormir en la cama, cocina dentro, esquina noroeste. Diccionario de piezas en `docs/tilesets/craftpix-home.md` (§1.6 tejado grande, §3 kit interior y muebles). Después, 2.7e3 (ventana y humo) y 2.7f.

**Decisiones vigentes:**
- 2.7 se parte en entregas a–f; la casilla del plan se marca al cerrar la 2.7f.
- La huella del solar = todo lo que se dibuja en el suelo (zócalo incluido); los muros, la puerta y la chimenea son tiles concretos dentro. Ningún lugar (store, estación, vendedor) va dentro de una huella: el solar gana la acción contextual.
- La chimenea de la sim está en (2,4); la del dibujo, en (2,1) (pieza de tejado `dy` −2). El humo de 2.7e3 sale de la pieza dibujada; el olor, de la de la sim.
- Levantar va con las manos. Los muros cortan vista, sonido y luz desde que se terminan las paredes.
- El jugador no choca con `blocked` (ni árboles ni muros): las colisiones son otra decisión.
- Refugio pobre = solar sin terminar. Sin coste hasta que existan frío, hambre o cansancio que el jugador note.
- La luz que se ve es la de la sim; cada luz se identifica por su `lightCause`. Los efectos salen de eventos o del snapshot.
- Medir draw calls: build con `VITE_DEVTOOLS=1`, `?new=1&seed=7`; `globalThis.__barbecho` da `app.probe.drawCalls`.

**Pendientes conocidos:**
- Hordas muy sensibles a la ruta del granjero scripteado: según dónde esté el buhonero, 30 días (seed 7) dan de 0 a 39 hordas y el invariante «una por estación» se rompe. El balance de hordas depende de por dónde pasa el jugador, no del mundo.
- Desde la cocina (2,7) no se llega a la puerta (alcance 1,5): para dormir hay que subir al escalón (2,6).
- El silo (3,1) roza la chimenea y el tejado dibujados. La sombra de la casa con tejado es larga a primera hora: revisar a ojo en el teléfono.
- La casa es de madera pero el fuego no la quema (fire-tables no conoce los solares).
- Un zombie en llamas que agarra no quema. Nadie deposita esporas (capa del overlay vacía).
- Baseline de bench vieja (avisos de +47 % a +4.300 %): regrabarla. `bench:alloc` sin combate, tala, fuego ni obra.
- Siguen de antes: labrado sin surcos; la granja atrae demasiados agarrones; petardo sin mecha; sin orden por y entre zombies.
