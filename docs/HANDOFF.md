# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** 2.6d3 proyectiles con vuelo (b3d26fe); cierra 2.6. `throw` mete un proyectil en `world.projectiles` (`world/projectiles.ts`, SoA de `combat.maxProjectiles`). Vuela ceil(`flightTicks` × distancia/alcance) ticks, mínimo 1. `systems/projectiles.ts` lo hace caer: emite `combat.landed` (cause = thrown), suena y aturde a quien esté allí en ese tick. Guardado v17, snapshot v9 (`snapshot-projectiles.ts`). En game, `render/fx/projectile-fx.ts` dibuja la piedra recta con estela y el petardo en parábola con sombra. `combat-fx` pinta la caída en el punto exacto (`flights.landing`): polvo para la piedra; onda, destello, humo y `scorch_01` durante un día para el petardo.

**Siguiente:** decidir con Fernando la tarea propuesta «2.6e Herramientas con verbo», que aún no está en el plan. Si no, 2.7 render de agentes y noche.

**Decisiones vigentes:**
- Un zombie al alcance del arma cuerpo a cuerpo gana al trabajo de granja en el botón («Golpear»); con tirachinas o petardo, el botón sigue haciendo la labor si no se arrastra.
- `noise` de un arma = ruido donde cae; quien lanza no suena. El ruido y el impacto llegan al caer, no al lanzar.
- Agarrado se rechaza todo menos `struggle`. El farmer scripteado forcejea pero nunca pelea.
- Los efectos de combate salen de eventos (cola) o del snapshot; game nunca deduce qué pasó.
- Parábola o línea y reventar o no se leen de `delivery` (`thrown` = parábola y revienta).

**Propuesta pendiente de OK (Fernando, 2.6d3):** la herramienta elegida decide el verbo de granja. Pala → labrar; manos → cosechar, plantar y regar (el selector necesita un hueco «manos»); hacha → talar y partir leña, y más adelante romper estructuras. La sim valida el verbo según la herramienta y rechaza con causa. Recomendado como tarea propia antes de 2.7.

**Pendientes conocidos:**
- Efectos revisados solo en capturas headless. Colocación, sombras, onda, humo y marca leen bien. La estela de la piedra, la mecha amarilla y el destello del petardo se veían flojos; tras el último ajuste (blanco aditivo) no se volvió a capturar. Toca ajustarlo a ojo en el teléfono.
- El render dibuja con el tick interpolado, que va ~1 tick detrás: el vuelo puede acabar un pelo antes del efecto.
- La resistencia sigue sin efecto visible. La cámara queda pegada al borde de arriba al empezar en el tile (0,0) del seed 7.
- La granja es un imán (~13 agarrones en 5 días en el seed 7): no calibrar hasta tener trampas, muros y población real.
- El petardo explota al caer, sin mecha. El movimiento, el esquive y los proyectiles no chocan con muros.
- La baseline de bench está vieja (avisos de +134 % a +3.472 % sin cambios reales): regrabarla. `bench:alloc` no tiene escenarios de combate.
- Siguen de antes: riesgo de estación sin hordas por sporeLure; chapoteo sin audio; 0 monedas al empezar; silbar de noche sin botón.
