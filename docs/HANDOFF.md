# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** 2.6b Lanzar y esquivar (58a4edc). `throw {weapon, x, y}` en `systems/combat-throw.ts`: cae como mucho al alcance y suena allí. La piedra aturde al zombie en pie más cercano dentro de `combat.aimTiles`; el petardo es un señuelo sin daño. `dodge {dx, dy}` en `systems/combat-dodge.ts`: el impulso lo aplica `movement.ts`. Campos `dodgeX/Y`, `dodgeUntil` e `invulnUntil` en `Player`. Guardado v15; el jugador sale a `core/serialize-player.ts`. Antes, 2.6a (f121d07): melee, aturdir, derribar y rematar.

**Siguiente:** 2.6c, agarrón: un zombie en contacto agarra (salvo `tick < invulnUntil`), se suelta con toques rápidos (comando nuevo) y cada agarrón sube la exposición. Heridas simples. Empezar con su plan corto. Luego 2.6d (input: swipe para esquivar, apuntar para lanzar, y efectos en game), que cierra la casilla 2.6 del plan.

**Plan de 2.6 acordado:** entregas a–d; kit fijo sin inventario (el arma va en el comando, como `crop` en `plant`); el petardo ya está en el kit.

**Decisiones vigentes:**
- `noise` de un arma = ruido donde golpea o cae; quien dispara o lanza no suena. Tirachinas 0,3: la oye un zombie a ~2 tiles del impacto.
- La piedra (`light`) nunca remata ni derriba: a distancia todo golpe solo aturde, y no apunta a los derribados.
- El esquive comparte la resistencia con las armas, pero tiene su propio cooldown (tras acabar el impulso), no `readyTick`.
- Contundente aturde y empuja; a un aturdido lo derriba. Cortante derriba. Un golpe cuerpo a cuerpo a un derribado lo remata.
- El remate y `combat.rose` llevan como causa el derribo (`memC`). `combat.thrown` es la causa del ruido y del aturdimiento a distancia.
- Fallar (sin objetivo, sin aliento, cooldown) se rechaza sin gastar nada. Durabilidad fuera hasta que haya reparación.
- Antes de un efecto diegético, buscar la textura en `docs/particulas.md`. Sombras atadas a cada objeto; `spreadChance` 0,08 pendiente del OK de Fernando.

**Pendientes conocidos:**
- Game aún no conoce `stunned`/`down` ni `throw`/`dodge`: no hay input ni efectos (2.6d).
- El petardo explota al caer, sin mecha; si al jugar pide retardo, es estado nuevo en la sim.
- El movimiento (y el esquive) no recorta al mapa ni choca con muros.
- La baseline de `tick.bench.ts` sigue vieja (+3600 %): regrabarla. `bench:alloc` no tiene escenarios de combate, incendio ni charcos.
- Riesgo de estación sin hordas por sporeLure; chapoteo sin audio; ondas de zombies asociadas por fila; smoke `boot` ruidoso con la máquina cargada.
- Siguen de antes: 0 monedas al empezar; árboles que no se queman del todo; iconos provisionales; nodo sin sprite; niebla, sal y nieve; silbar de noche sin botón.
