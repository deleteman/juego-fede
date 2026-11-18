# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** 2.6f Silbar como botón propio (088b2eb sim, 34acda3 game). `contextAction` sin objetivo da `CONTEXT.none` de día (botón apagado, sin etiqueta) y `sleep` de noche; `CONTEXT.whistle` ya no existe. Silbar es `ui/whistle-button.ts`: círculo r=13 en (460,160), encima de la etiqueta del contextual, tecla F; agarrado, el toque sigue yendo a forcejear. Icono `custom:whistle` (corchea con contorno) en `render/pixel-icons.ts`, que se suma a `CUSTOM_SPRITES`; ref en `render.json` → `ui.whistle`. Efecto `CFX.whistled` en combat-queue/combat-fx: tres anillos `circle_02` desde el jugador.

**Siguiente:** 2.7 Render de agentes y noche (pool y un pase de dibujo, sombras de silueta, overlay de campos, noche con luces, efectos diegéticos pendientes). Empezar midiendo draw calls con 300 agentes.

**Decisiones vigentes:**
- La herramienta viaja en el comando; la sim no guarda qué se lleva en la mano. Cada herramienta hace solo sus verbos.
- Las acciones que no dependen de la herramienta van en botón propio, nunca en el selector ni en el contextual.
- Talar es un hachazo por pulsación; lo talado no vuelve a crecer.
- Un zombie al alcance del arma cuerpo a cuerpo en mano gana a la labor («Golpear»).
- `noise` de un arma = ruido donde cae o golpea; quien lanza no suena. Agarrado se rechaza todo menos `struggle`.
- Los efectos salen de eventos (combat-queue, que incluye `tree.*` y `player.whistled`) o del snapshot; game nunca deduce qué pasó.

**Pendientes conocidos:**
- Las ondas del silbido se leen poco de noche en headless; ajustar tamaño y alfa a ojo en el teléfono, igual que la sacudida y astillas de la tala.
- El jugador nace en (0,0), en la esquina del mapa (`createPlayer`): media figura fuera de cámara al empezar.
- `ui.action.whistle` queda en content sin uso.
- La leña aún no sirve para nada; no hay colisiones; no hay aviso diegético al rechazar un verbo por la herramienta.
- La baseline de bench está vieja (avisos de +40 % a +4.000 % sin cambios reales): regrabarla. `bench:alloc` sin escenarios de combate ni tala.
- Siguen de antes: labrado sin surcos; la granja atrae demasiados agarrones; el petardo sin mecha; riesgo de estación sin hordas; se empieza con 0 monedas.
