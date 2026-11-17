# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** 2.6d2 efectos de combate, solo en game (b1260b5, y 65a1844 para selector y botón). Los eventos `combat.*` entran por `main.ts` en una cola anillo (`app.combat`, `render/fx/combat-queue.ts`). `render/fx/combat-fx.ts` tiene un pool de 24 imágenes del Kenney Particle Pack: un golpe dibuja el arco del arma y encima chispa (aturde), polvo (derriba) o arañazo (remata); esquivar y soltarse levantan polvo; morder da destello. `render/fx/player-fx.ts` lee el snapshot: agarrado, el jugador tiembla y se pega al zombie con un anillo de `grab.taps` puntos que se encienden con cada toque; al soltarse, empujón; herido, cojea. La cámara sigue un ancla sin efectos. `agents-view` dibuja al aturdido con estrellitas y al derribado tumbado. El arco de cada arma está en `content render.weaponArcs`, y `load.ts` comprueba que esa arma sea cuerpo a cuerpo. Antes: 2.6d1 (63bbb0b) input de combate.

**Siguiente:** 2.6d3, proyectiles con vuelo en la sim: tiempo de vuelo por arma en content (piedra 1–2 ticks, petardo ~6); impacto, ruido y aturdido al caer; tabla pequeña de proyectiles en vuelo, en el snapshot y en el guardado (sube versión). Render: piedra recta con estela `trace_01_rotated`, petardo en parábola con su sombra; al caer, `circle_03` + `star_09` + humo y marca `scorch_01` que dura. Añadir sus texturas a `COMBAT_TEXTURES` (combat-fx.ts). Cierra la casilla 2.6.

**Decisiones vigentes:**
- Un zombie al alcance del arma cuerpo a cuerpo gana al trabajo de granja en el botón («Golpear»); con tirachinas o petardo, el botón sigue haciendo la labor si no se arrastra.
- `noise` de un arma = ruido donde golpea o cae; quien dispara o lanza no suena.
- El vuelo de un proyectil vive en la sim, no solo en el render: lo que el jugador ve caer es lo que los zombies oyen.
- Agarrado se rechaza todo menos `struggle`. El farmer scripteado forcejea pero nunca pelea.
- Los efectos de combate salen de eventos (cola) o del snapshot (player-fx); game nunca deduce qué pasó.
- Las texturas de efectos se cargan por nombre con `fxKey` en Preload desde `COMBAT_TEXTURES`; el test comprueba que existen en el pack.

**Pendientes conocidos:**
- Los efectos solo se han comprobado headless (sin errores de consola ni 404 durante dos días a 100×), no a ojo: los tamaños y tintes pueden pedir ajuste en el teléfono.
- Un golpe a distancia (aturdido por el tirachinas) solo saca la chispa, sin arco; el vuelo llega en 2.6d3.
- Tras la prueba de Fernando (65a1844): el selector es icono dibujado a mano sobre un cuadro y el botón se pone rojo, late y destella al poder golpear (`ui/attack-cue.ts`). Pendiente de su veredicto: si además el marco del tile objetivo se pone rojo sobre el zombie en el mundo.
- La resistencia sigue sin efecto visible. La cámara queda pegada al borde de arriba al empezar en el tile (0,0) del seed 7.
- La granja es un imán (~13 agarrones en 5 días con el jugador quieto en el seed 7; más con el farmer): no calibrar hasta tener trampas, muros y población real.
- El petardo explota al caer, sin mecha. El movimiento y el esquive no recortan al mapa ni chocan con muros.
- La baseline de bench está vieja (avisos de +144 % a +3.500 % sin cambios reales): regrabarla. `bench:alloc` no tiene escenarios de combate.
- Siguen de antes: riesgo de estación sin hordas por sporeLure; chapoteo sin audio; 0 monedas al empezar; silbar de noche sin botón.
