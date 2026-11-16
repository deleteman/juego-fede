# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** 2.5a Micelio (f7ede4c, arreglo de visibilidad 59acb84): `systems/mycelium.ts` (pasada horaria hacia un objetivo por casilla; nodos de a uno), `world/mycelium.ts`, `config/mycelium.json`, guardado v11, snapshot v5 con `NODE_CROP`, invariantes de rango y de media del primer verano (≤ 37), nodo violeta en la vista, línea de nodos en el overlay F3. La 2.5 sigue abierta (casilla sin marcar).

**Siguiente:** 2.5b Cal y fuego: comandos `lime` e `ignite` (artículos `lime` y `matches` del buhonero, se gastan), fuego por casilla que se propaga por hierba (`meadow`), madera y cultivos con el viento (`ctx.rng.for('fire')`), quema esporas, emite luz y sonido; cadena `fire.ignited → fire.spread → crop.burned` en la Crónica. Lleva sus efectos diegéticos (chispas, humo y ceniza; polvo de cal; esporas al brotar un nodo) por el pilar 4. Hecho cuando un test enciende a barlovento del trigo y la Crónica dice que se quemó, y los efectos se ven; entonces se marca la 2.5. Después, la 2.5c (Leer el suelo).

**Decisiones vigentes:**
- Cal y cerillas se compran al buhonero y, cuando haya exploración, también aparecen en edificios abandonados (pedido de Fernando): modelarlos como objetos normales, sin exclusividad de tienda.
- Objetivo = Σ pesos·propiedad − sol − drenaje, recortado a `targetMax` (200: un techo bajo igualaba a toda la sombra y la hacía brotar a la vez). El término de sombra es sombra × humedad: la sombra seca no cría hongo, y por eso el verano depende de la lluvia (σ 5).
- Los troncos y lo tapado por copas (`farmTables.open = 0`) saturan y alimentan la red, pero no brotan: los nodos salen al pie del árbol (sombra 0,5), donde se ven.
- Las casillas saturadas esperan en `saturation − 1e-3`; cada `minHoursBetween` brota una al azar (una tirada) y tira de la red en `drainRadius`. Sin esto, un otoño lluvioso llenaba los 64 nodos en un día.
- Motivo del nodo = término positivo mayor; solo los restos dan causa (el `plantEvent` del cultivo podrido).
- Un nodo deja la casilla sin labrar ni restos y rechaza `till` (`REJECT.node`); la acción contextual no ofrece labor sobre él. Cal/fuego deberán quitar el nodo de `nodeTile` (swap-remove) y emitir su evento.
- El invierno (`seasonRate.winter = 0`) congela la esporulación y los nodos no sueltan esporas.

**Pendientes conocidos:**
- Con el seed 7 por defecto y el jugador quieto, el primer otoño es seco y no brota ningún nodo; para verlos, `?new=1&seed=6`. Con el `farmer`, 0–6 nodos por otoño. Revisar el ritmo cuando lleguen la cal y el fuego.
- No hay cadáveres (llegan con el combate, 2.6): `target.organic` solo ve restos y cultivos pasados.
- El nodo usa el sprite de restos teñido; falta un sprite propio (y la lámpara UV para ver la capa).
- Sin bench propio del micelio (es horario); el tick completo pasó de 0,271 a 0,396 ms.
- Siguen de 2.4: ruido de hordas repetidas sobre el mismo corro; baseline de `tick.bench.ts` vieja (+4531 %): regrabarla.
- Siguen de 2.3/2.2: sin colisión con muros ni combate; snapshot sin ids; niebla, sal, nieve; silbar de noche sin botón.
