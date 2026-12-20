# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** 3.3u1, tema, fuente y layout de la UI (0df890d).
- `ui/kit/theme.ts` (COLOR, ALPHA, SPACE, TEXT, LAYER, FX), `font.ts` (medida sin Phaser: `textWidth`, `BODY`, `TITLE`, `missingGlyphs`), `layout.ts` + `wrap.ts` (puros, con tests de propiedades), `font-sample.ts` (`loadUiFonts`, muestra con `?fonttest=1`).
- Fuente 5×7 propia, regular y negrita: `python3 packages/tools/src/gen-ui-font.py` regenera los PNG + XML de `public/assets/ui-font/` y `ui/kit/font-metrics.ts` (no editar a mano). Celda de 12 px de alto: el alto de línea es 12.
- Revisada con capturas por un subagente: nítida, sin glifos confundibles (3/J, 0/O, 1/l), acentos con fila libre.

**Siguiente:**
- `/fase 3.3u2`: kit (primitivas y componentes en pools), zonas con márgenes seguros, enrutador de toques y galería `?ui=gallery`.
- La prueba de la receta del foco señuelo en el teléfono se hace en 3.3u5 y cierra también 3.3. Después, `/fase 3.3b`.

**Decisiones vigentes (OK de Fernando):**
- Fuente generada, no de los packs (no había ninguna). Título = negrita de la misma fuente a 1×, nunca 2×.
- Cables gratis; las 13 piezas, disponibles desde el principio. Los planos llegan con las ruinas.
- Con el modo montar abierto, un toque es del modo si cae en una casilla a tu alcance o en una pieza colocada; si no, el joystick sigue. Un agarrón sigue forcejeando con cualquier toque.

**Pendientes conocidos:**
- Layout: con un `fill` en el eje cruzado estira; `justify` solo actúa si no hay `fill`. Un carácter que falta se mide y pinta como «?» (`content:check` de los textos de UI llega con la migración de vistas).
- Ninguna vista usa aún el kit; siguen con monospace del navegador hasta u3–u5.
- Mochila: los números de la barra (6 px) se leen justo; el «3» parece una «J» (lo arregla la fuente nueva al migrar la barra).
- Iconos ambiguos: el aspersor de cal parece un bidón y el foco, un caballete.
- Decisión pendiente de Fernando: color propio para el cable de corriente y marca en el mundo de la pieza sin corriente.
- El aviso de foco que alumbra su fotocélula usa `radius` de content, no el campo de luz real.
- De 3.2: sprites de cadáver provisionales, pilas que no se mueven al rozarlas, la cuchilla no mira muros (3.3b).
- `bench:alloc` «lejos» falla a ratos (unos 180 B/hora): (reincidente) hay que proponer un arreglo. updateFields va +30–40 % sobre la baseline.
