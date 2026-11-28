# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** 3.3a2a, las trampas se ven (658b7d9). Sin UI todavía: solo lectura de `frame.traps` y eventos `trap.*`.
- `render/trap-view.ts`: pieza + sombra (placa y foso planos, sin sombra), apagada si está sin tensar o con la batería vacía, cables de centro a centro, nodo encendido con brillo y pulso por el cable con señal (sobre la noche).
- `render/trap-sprites.ts`: 13 siluetas provisionales (`render.components` en content). `render/fx/trap-queue.ts` + `trap-fx.ts`: efecto en el sitio por evento. La sim exporta `TRAP_EVENTS`, `TRAP_REJECT` y `HIT`.
- Probe de captura (receta del foco señuelo + las 13 piezas, día/noche): `scratchpad/shot1/shot.mts` de la sesión anterior; rehacerlo si se borró (usa `sim/tests/traps-rig.ts` y un guardado en IndexedDB).

**Siguiente:** 3.3a2b, el modo montar en `packages/game` (plan aprobado):
- Botón propio «montar» bajo el de silbar (fuera de la rotación de herramientas). Rejilla de casillas a tu alcance (`farm.reach`, la sigue al moverte) y fila de 13 iconos (`componentFrame` de trap-view).
- Tocar pieza → fantasma en el suelo con el `cost-chip` encima; el cable trampa se arrastra con el total. Toque → `trapPlace`.
- Cablear: tocar origen y luego destino; si hay varios puertos (`COMPONENT_INPUTS` de content, `power` si la pieza tiene `draw`), menú de puerto con `menu-view`.
- Tocar una pieza colocada: Probar (sensor de día) · Rearmar · Retirar. Avisar de `trap.rejected` con sus `TRAP_REJECT_KEYS`.
- El modo no pausa la sim; mientras está abierto el botón contextual no golpea. Modelo puro + vista en `ui/build-mode/`, archivos < 300 líneas; textos en `content/text`.
- Hecho cuando la receta del foco señuelo se monta en el teléfono en menos de un minuto (contar toques con un probe).

**Decisiones vigentes (OK de Fernando):**
- Cables gratis; las 13 piezas, disponibles desde el principio. Los planos llegan con las ruinas.
- La luz atrae ya en 3.3a; solo ventana y foco. El fuego no atrae.
- Redibujar en 3.3a2b las siluetas que se leen como otra cosa: cuchilla (parece ventilador), altavoz (cámara), placa (lingote), batería (carrito).

**Pendientes conocidos:**
- La fotocélula no puede «apagar las luces de la granja»: aún no hay luces de granja conmutables.
- Un foco dentro del radio de su propia fotocélula parpadearía: avisarlo en la UI de 3.3a2b o separar las piezas.
- De 3.2: sprites de cadáver provisionales, pilas que no se mueven al rozarlas, la cuchilla no mira muros (3.3b).
- `bench:alloc` «lejos» intermitente (5057 vs 183 B/hora con los mismos eventos) y updateFields +37 % sobre la baseline: regrabar la baseline al cerrar el hito.
