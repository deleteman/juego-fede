# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** 3.3a2b, el modo montar (f202e74). Ajustes por feedback: chip de coste legible (9d5e14d) y ficha de cada pieza, con acciones según la pieza (bbcc83c). Con eso, 3.3 queda entera salvo la prueba en el teléfono.
- `ui/build-mode/model.ts` (puro, con tests), `strip.ts` (franja, acciones, línea de ayuda), `build-mode.ts` (reparte los toques), `ui/build-button.ts` (tecla B), `render/build-overlay.ts` (rejilla, fantasma, chip, aro).
- La sim exporta `inTrapReach`, `tripwireTileCount` y `wirePorts` (`core/trap-rules.ts`) y los usa al validar.
- Orden de la franja = orden de las claves de `render.components` en content.
- Probe (receta del foco señuelo por toques, con capturas): `scratchpad/taps1/taps.mts` de esta sesión. Da 26 toques y 2,3 s andando, sin rechazos. Rehacerlo si se borró: guardado inyectado y `__barbecho.app/game` para la cámara.

**Siguiente:**
- Fernando monta la receta en el teléfono (APK). Si tarda menos de un minuto, marcar 3.3 en el plan.
- Después, `/fase 3.3b` (vallas y barricadas con la rejilla de 3.3).

**Decisiones vigentes (OK de Fernando):**
- Cables gratis; las 13 piezas, disponibles desde el principio. Los planos llegan con las ruinas.
- Mientras el modo está abierto, un toque es del modo si cae en una casilla a tu alcance o en una pieza colocada. Si no, el joystick sigue funcionando. Un agarrón sigue forcejeando con cualquier toque.

**Pendientes conocidos:**
- Balance, decisión de Fernando: la mochila lleva 20 unidades y la receta completa del GDD (dos baterías, cable trampa de 5) pide 27. Con una batería y un cable trampa de 2 cabe justo. Las opciones son dos viajes, piezas más baratas o una mochila mayor.
- Iconos ambiguos según la revisión: el aspersor de cal parece un bidón y el foco, un caballete.
- Decisión de Fernando pendiente: pintar de otro color el cable de corriente y marcar en el mundo la pieza sin corriente (hoy solo lo dice la ficha).
- La fotocélula da 1 a oscuras (OK de Fernando, por ahora); su ficha lo dice.
- El aviso de foco que alumbra su fotocélula usa `radius` de content, no el campo de luz real.
- De 3.2: sprites de cadáver provisionales, pilas que no se mueven al rozarlas, la cuchilla no mira muros (3.3b).
- `bench:alloc` «lejos» falla en la mitad de los `pnpm check` y pasa al repetirlo (unos 180 B/hora): (reincidente) toca proponer un arreglo, porque ya es ruido. updateFields va +30–40 % sobre la baseline.
