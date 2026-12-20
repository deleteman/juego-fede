# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** 3.3u2, kit, zonas y toques (b4660b4).
- `ui/kit/`: `state.ts` (5 estados → estilo, tabla pura), `panel-texture.ts` (9-slice generado: oscuro/papel × plain/lit/down/short), `pool.ts`, `prims.ts` (Panel, Label, Icon, IconLabel, `show`, `contains`), `comp/` (chip, button, slot, card, list-row, strip, toast).
- Patrón: cada widget tiene `node`; el dueño llama `layoutRoot` y, si devolvió true, `sync()`. Se crea el panel antes que su contenido (`attach`) para que quede debajo a igual profundidad.
- `zones.ts` (puro, con test) + `safe-area.ts` (lee `env(safe-area-inset-*)`). `touch-router.ts` (puro, con test); `scenes/ui.ts` le delega todo, con los destinos en `ui/touch-targets.ts` y joystick/swipe en `input/touch-pad.ts`.
- Galería `?ui=gallery` (`&page=2`, `&page=3` = zonas con los márgenes del dispositivo), smoke en `tests/smoke/gallery.spec.ts`. Revisada por subagente en tres rondas: sin solapes.

**Siguiente:**
- `/fase 3.3u3`: migrar el modo montar (ficha → `Card` en la zona `card`, chip de coste → `Chip`, franja → `Strip` en `strip`) y quitarle su reparto de toques propio (pasa a destinos del router).
- La prueba del foco señuelo en el teléfono se hace en 3.3u5 y cierra 3.3. Después, `/fase 3.3b`.

**Decisiones vigentes (OK de Fernando):**
- Fuente generada, no de los packs (no había ninguna). Título = negrita de la misma fuente a 1×, nunca 2×.
- Cables gratis; las 13 piezas, disponibles desde el principio. Los planos llegan con las ruinas.
- Con el modo montar abierto, un toque es del modo si cae en una casilla a tu alcance o en una pieza colocada; si no, el joystick sigue. Un agarrón sigue forcejeando con cualquier toque.

**Pendientes conocidos:**
- Propuesta para Fernando: «…» por letras («refinar bio…») en vez de por palabras («refinar…»), que desaprovecha hasta 20 px. Hoy los tests de layout fijan por palabras; no se cambió.
- Ninguna vista usa aún el kit ni las zonas; siguen con monospace hasta u3–u5. Efectos (`FX`) sin pool de tweens: los avisos aparecen y se van sin fundido.
- «Apagado» en un botón de icono oscuro se nota poco (ALPHA.off 0.45). La ranura vacía casi no se ve sobre el mapa. Las etiquetas de la página 3 de la galería salen apagadas.
- Router: el selector de arma se consulta ahora antes que el modo montar (no se solapan en pantalla). `whistle.up` solo llega con el dedo que lo pulsó.
- Layout: un `fill` en el eje cruzado estira; `justify` solo actúa sin `fill`. Un carácter que falta se pinta como «?».
- Iconos ambiguos: aspersor de cal (bidón), foco (caballete), fotocélula (pequeña). Pendiente de Fernando: color del cable de corriente y la marca de una pieza sin corriente.
- De 3.2: sprites de cadáver provisionales, pilas que no se mueven al rozarlas, la cuchilla no mira muros (3.3b).
- `bench:alloc` «lejos» falla a ratos (≈180 B/hora): (reincidente) hay que proponer un arreglo. updateFields va +40 % sobre la baseline.
