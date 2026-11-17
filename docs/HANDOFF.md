# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** 2.6c Agarrón, exposición y heridas (8eb33bb). `systems/grab.ts`: quien persigue llega al contacto (`combat.grab.contactTiles`) y agarra; `struggle` (toque rápido) suelta y derriba al zombie; si no, muerde a `biteTicks`. Tras soltarse o morder, el zombie queda calmado (`agents.calm`, `calmTicks` = 1 día): ni ve, ni oye, ni huele al jugador y se levanta merodeando. `systems/exposure.ts`: 0–1, sube con esporas, agarrón y mordisco, baja durmiendo. Herida = pierna, cojea, se cura en `body.wound.nightsToHeal` noches (rest.ts). Guardado v16. Antes: 2.6b (58a4edc) lanzar y esquivar; 2.6a (f121d07) melee.

**Siguiente:** 2.6d, input y efectos en game: swipe para esquivar, apuntar para lanzar, ráfaga de toques para `struggle` mientras `grabbedBy` ≠ −1, y efectos diegéticos de aturdido/derribado/agarrón/cojera. Cierra la casilla 2.6 del plan. Empezar con su plan corto.

**Plan de 2.6 acordado:** entregas a–d; kit fijo sin inventario (el arma va en el comando); el petardo ya está en el kit.

**Decisiones vigentes:**
- `noise` de un arma = ruido donde golpea o cae; quien dispara o lanza no suena.
- La piedra (`light`) nunca remata ni derriba; a distancia todo golpe solo aturde.
- El esquive comparte la resistencia con las armas, pero tiene su propio cooldown.
- Contundente aturde y empuja (a un aturdido lo derriba); cortante derriba; golpe a un derribado lo remata.
- Soltarse de un agarrón = derribo con causa `combat.released` (en `memC`): el remate apunta al forcejeo.
- Agarrado se rechaza todo menos `struggle` (motivo `grabbed`, también en `sleep`). `struggle` sin agarrón no hace nada ni emite.
- Exposición sin umbrales aún (tos, fiebre, giro llegan con la medicina); el sol todavía no la baja.
- El farmer scripteado forcejea pero nunca pelea: si pelea, extermina la población y no hay hordas.
- Antes de un efecto diegético, buscar la textura en `docs/particulas.md`.

**Pendientes conocidos:**
- El snapshot aún no lleva `grabbedBy`, `wound`, `exposure` ni `calm`: hace falta para 2.6d.
- La granja es un imán: con el farmer quieto, ~65 agarrones/día (seed 7) y `zombies.herded` ×45. No calibrar aún: se revisa cuando haya trampas y muros y la población del escenario real (hoy 300 de prueba).
- El petardo explota al caer, sin mecha. El movimiento (y el esquive) no recorta al mapa ni choca con muros.
- La baseline de `tick.bench.ts` sigue vieja: regrabarla. `bench:alloc` sin escenarios de combate, incendio ni charcos.
- Siguen de antes: riesgo de estación sin hordas por sporeLure; chapoteo sin audio; 0 monedas al empezar; iconos provisionales; silbar de noche sin botón.
