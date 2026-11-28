# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** 3.3a, la parte de sim y contenido de 3.3 (2c52eb4). Detalle en la ampliación del ADR 0005.
- Coste por pieza en `data/components/*.json` (`cost`; el cable trampa por casilla). Colocar gasta de la mochila; retirar devuelve.
- Foco `spotlight`: luz mientras su entrada vale 1. `systems/zombies-lure.ts`: la ventana del hogar y, de noche, los focos encendidos atraen.
- `trapTest {id}`: prueba de día sobre placa, cable trampa o fotocélula (`traps.testTicks`).
- Snapshot v18: `frame.traps` (id, kind, flags `TRAP_FLAG` armado/encendido, charge, casillas; cables con `WIRE_FLAG.on`). Guardado v25.
- `decoy-recipe.test.ts`: la receta del foco señuelo montada con comandos funciona de punta a punta.

**Siguiente:** 3.3a2, la UI de colocación y cableado en `packages/game`. Plan aprobado:
- Botón propio «montar» (fuera de la rotación de herramientas) y rejilla de las casillas a tu alcance.
- Fila de iconos con siluetas distintas por pieza. Fantasma en el suelo con el chip de coste encima; arrastrar el cable trampa muestra el total.
- Cablear: tocar el origen y luego el destino, con menú de puerto si hay a/b/power.
- Señales: el nodo se enciende y un pulso recorre el cable. `trap.hit` deja su efecto en el sitio. Todo con pool y con sombra.
- «Probar» al tocar un sensor de día.
- Hecho cuando la receta del foco señuelo se monta en el teléfono en menos de un minuto.
- Componentes de la colocación genéricos (pieza = coste + huella + casilla o tramo): 3.3b los reutiliza para las vallas.

**Decisiones vigentes (OK de Fernando):**
- Cables gratis; las 13 piezas, disponibles desde el principio. Los planos llegan con las ruinas.
- La luz atrae ya en 3.3a; solo ventana y foco. El fuego no atrae (si se quiere, es una decisión de balance aparte).
- De 3.2 siguen vigentes: el foso se llena de cadáveres, el jugador no cae ni se corta, y los cadáveres se limpian con cal o fuego.

**Pendientes conocidos:**
- La fotocélula no puede «apagar las luces de la granja» de la receta del GDD: aún no hay luces de granja que se enciendan o apaguen.
- Un foco dentro del radio de su propia fotocélula parpadearía (se ilumina a sí misma): avisarlo en la UI o separar las piezas.
- Lo que arrastra 3.2: sprites de cadáver provisionales, pilas que no se mueven al rozarlas, la cuchilla no mira muros (3.3b).
- `bench:alloc` «lejos» a veces rojo y updateFields +33 % sobre la baseline (desde 3.0): regrabar la baseline al cerrar el hito.
