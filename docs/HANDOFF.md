# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** 2.5a Micelio (f7ede4c): `systems/mycelium.ts` (pasada horaria hacia un objetivo por casilla; nodos de a uno), `world/mycelium.ts`, `config/mycelium.json`, guardado v11, snapshot v5 con `NODE_CROP`, invariantes de rango y de media del primer verano (≤ 24), nodo violeta en la vista. La 2.5 sigue abierta (casilla sin marcar).

**Siguiente:** 2.5b Cal y fuego: comandos `lime` e `ignite` (artículos `lime` y `matches` del buhonero, se gastan), fuego por casilla que se propaga por hierba (`meadow`), madera y cultivos con el viento (`ctx.rng.for('fire')`), quema esporas, emite luz y sonido; cadena `fire.ignited → fire.spread → crop.burned` en la Crónica. Hecho cuando un test enciende a barlovento del trigo y la Crónica dice que se quemó; entonces se marca la 2.5.

**Decisiones vigentes:**
- Cal y cerillas se compran al buhonero y, cuando haya exploración, también aparecen en edificios abandonados (pedido de Fernando): modelarlos como objetos normales, sin exclusividad de tienda.
- Objetivo = Σ pesos·propiedad − sol − drenaje, recortado a `targetMax` (200: un techo bajo igualaba a toda la sombra y la hacía brotar a la vez). La sombra pesa más que la lluvia a propósito.
- Las casillas saturadas esperan en `saturation − 1e-3`; cada `minHoursBetween` brota una al azar (una tirada) y tira de la red en `drainRadius`. Sin esto, un otoño lluvioso llenaba los 64 nodos en un día.
- Motivo del nodo = término positivo mayor; solo los restos dan causa (el `plantEvent` del cultivo podrido).
- Un nodo deja la casilla sin labrar ni restos y rechaza `till` (`REJECT.node`); la acción contextual no ofrece labor sobre él. Cal/fuego deberán quitar el nodo de `nodeTile` (swap-remove) y emitir su evento.
- El invierno (`seasonRate.winter = 0`) congela la esporulación y los nodos no sueltan esporas.

**Pendientes conocidos:**
- La red casi no avanza sola: con el `farmer`, 0–4 nodos en el primer otoño y pocos más en el segundo año, todos a la sombra profunda. Revisar con la cal y el fuego, cuando el jugador pueda contestar.
- No hay cadáveres (llegan con el combate, 2.6): `target.organic` solo ve restos y cultivos pasados.
- El nodo usa el sprite de restos teñido; falta un sprite propio (y la lámpara UV para ver la capa).
- Sin bench propio del micelio (es horario); el tick completo pasó de 0,271 a 0,396 ms.
- Siguen de 2.4: ruido de hordas repetidas sobre el mismo corro; baseline de `tick.bench.ts` vieja (+4531 %): regrabarla.
- Siguen de 2.3/2.2: sin colisión con muros ni combate; snapshot sin ids; niebla, sal, nieve; silbar de noche sin botón.
