# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** 2.6d1 input de combate (63bbb0b). Snapshot v8 con el jugador en los bytes 28–31 (`PLAYER_FLAG` agarrado/herido/esquivando, resistencia, exposición y toques; `core/snapshot-player.ts`); la tabla de granja pasó a `core/snapshot-farm.ts`. `contextAction` da `struggle` si está agarrado y `attack` si el arma elegida es cuerpo a cuerpo y hay un zombie a su alcance. En game: `ui/weapon-chip.ts` (toque o Q rota el kit); con un arma a distancia, mantener y arrastrar el botón apunta (`app.aim`, línea de puntos en World) y soltar lanza (T lanza al frente); swipe en la mitad derecha esquiva (Shift); agarrado, cualquier toque forcejea. Gestos puros en `input/gestures.ts`. Antes: 2.6c (8eb33bb) agarrón y heridas.

**Siguiente:** 2.6d2, efectos diegéticos solo en game (`src/render/fx/combat-fx.ts`, con pool, disparados por los eventos `combat.*` que traen el tile y por el snapshot). Golpes: arco `slash_01` (pala) o `slash_03` (hacha); chispa `star_07` si aturde, polvo `smoke_07` si derriba, `scratch_01` si remata. Esquive: polvo `smoke_03`. Zombie aturdido con estrellitas; derribado, tumbado con su sombra. Agarrón (lo pidió Fernando: hoy parece que el juego se trabó): el jugador tiembla pegado al zombie, mota por toque, progreso visible con `grabTaps`; al soltarse, empujón con polvo; mordisco con destello; herido cojea.
**Después:** 2.6d3, proyectiles con vuelo en la sim: tiempo de vuelo por arma en content (piedra 1–2 ticks, petardo ~6); impacto, ruido y aturdido al caer; tabla pequeña de proyectiles en vuelo, en el snapshot y en el guardado (sube versión). Render: piedra recta con estela `trace_01_rotated`, petardo en parábola con su sombra en el suelo; al caer, `circle_03` + destello `star_09` + humo y una marca chamuscada (`scorch_01`) que dura un rato. Cierra la casilla 2.6.

**Decisiones vigentes:**
- Un zombie al alcance del arma cuerpo a cuerpo gana al trabajo de granja en el botón (la etiqueta cambia a «Golpear»); con tirachinas o petardo elegidos, el botón sigue haciendo la labor si no se arrastra.
- Las constantes de gestos (swipe 24 px / 250 ms, apuntar 10 px + 6 px por tile) son ajustes táctiles en código, no balance.
- `noise` de un arma = ruido donde golpea o cae; quien dispara o lanza no suena.
- El vuelo de un proyectil vive en la sim, no solo en el render: lo que el jugador ve caer es lo que los zombies oyen.
- Agarrado se rechaza todo menos `struggle`. El farmer scripteado forcejea pero nunca pelea.
- Antes de un efecto diegético, buscar la textura en `docs/particulas.md`.

**Pendientes conocidos:**
- El selector de arma es texto, sin icono; no hay barra de resistencia (va como efecto diegético, no como UI).
- La granja es un imán (~65 agarrones/día con el farmer quieto, seed 7): no calibrar hasta tener trampas, muros y la población real.
- El petardo explota al caer, sin mecha. El movimiento y el esquive no recortan al mapa ni chocan con muros.
- La baseline de bench está vieja (avisos de +150 % a +3.000 % en tick, snapshot y farm sin cambios reales): regrabarla. `bench:alloc` sin escenarios de combate.
- Siguen de antes: riesgo de estación sin hordas por sporeLure; chapoteo sin audio; 0 monedas al empezar; silbar de noche sin botón.
