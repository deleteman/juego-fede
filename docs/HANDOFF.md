# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** 2.5c1 Charcos en la sim (c653341). En cada tile, el agua es la humedad más el charco: lo que el suelo saturado no bebe queda encima y se va con el drenaje y el sol (`farm.ts`). Hay hondonadas (capa oculta `hollow` del mapa → `terrain.hollow`), que reciben la lluvia × `farm.puddle.runoff`. `systems/puddles.ts` emite el episodio `puddle.formed`/`puddle.dried` y el chapoteo (`splashAt`, que llama `movement`). Bajo un charco, el cultivo se ahoga (`WITHER.drowned`) y el micelio suma el término `puddle`. Guardado v13 (bloque water) y snapshot v7 (`frame.moisture` y `frame.puddle` por tile, u8).

**Siguiente:** 2.5c2 Leer el suelo en el render. Una capa estática de sombra desde `terrain.shade`; una capa de humedad repintada solo cuando cambia el byte cuantizado; los charcos desde `frame.puddle` (0 = no hay); ondas al entrar en un charco y huellas de agua que se secan detrás del jugador, con pool en `render/fx` (reutilizar `particles.ts`). Al terminar, la 2.5c queda entera: marcar la casilla.

**Decisiones vigentes:**
- La variación de «drena peor» la dan las hondonadas, no el suelo (el 96 % del mapa es pradera). Con el seed 7, una lluvia de unas 4 h encharca las 99 casillas de hondonada, que tardan alrededor de un día en secarse.
- Las hondonadas nunca caen a la sombra de un árbol (`gen-map`). Ahí no se secan, crían nodos y las esporas se llevan a los zombies: se acaban las hordas y se rompe el invariante de `test:sim`.
- Hay una hondonada fija en (13,3), a la vista desde el inicio y fuera del huerto de `tests/sim/farmer.ts`.
- Un episodio son dos líneas de Crónica: al formarse (con la lluvia como causa) y al secarse el último charco (con cuántas casillas llegó a cubrir). La causa del chapoteo y del ahogo es el `puddle.formed`.
- El byte de charco del snapshot ya aplica `minDepth`: el render no decide qué es un charco.
- Combustible y propagación: siguen como en 2.5b1. `spreadChance` 0,08 sigue pendiente del OK de Fernando.

**Pendientes conocidos:**
- Riesgo: un solo nodo de micelio cerca del jugador puede dejar una estación sin hordas (sporeLure). Hasta ahora no saltaba porque no había nodos en 30 días; vigilarlo en `pnpm days`.
- El chapoteo no suena en `src/audio`: solo existe en el campo de sonido (como el fuego).
- La baseline de `tick.bench.ts` es vieja (+3379 %): regrabarla. `pnpm bench:alloc` no tiene escenarios con incendio ni con charcos.
- Al empezar se tienen 0 monedas: para probar el fuego hay que vender antes una cosecha.
- Siguen de antes: los árboles no se queman del todo; los iconos de cal y cerillas son provisionales; el nodo no tiene sprite propio; sin colisión con muros ni combate; niebla, sal y nieve; silbar de noche sin botón.
