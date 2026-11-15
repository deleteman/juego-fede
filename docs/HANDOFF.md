# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** tarea 1.6 (render de la granja), entregas (a) y (b): render, día y noche, lluvia, HUD (864651a); mapa en color con Kenney Tiny Town y Tiny Farm, hoja combinada de packs (1426dec, 78c5b23); estructuras de varios tiles con copa sobre el jugador (9c1e348).

**Siguiente:** 1.6, entrega (c). El botón contextual (y la tecla E) para labrar, sembrar, regar, cosechar y recoger. Los menús del silo, la bodega, la prensa, la cocina y el buhonero con el UI Pack Pixel Adventure, ya cargado pero sin usar. El menú del atardecer (refugiarse o salir, sin consecuencias todavía). Revisar en pantalla cómo se ven los cultivos, que aún no se han visto porque no se puede labrar desde el juego.

**Decisiones vigentes:**
- Los sprites se referencian como `pack:índice` en `render.json`, y `content:check` valida el pack y el índice.
- Las estructuras viven en `packages/content/data/structures/`, con rejilla (`-1` vacío), `over` (filas que tapan al jugador) y tipo (`tree` o `building`). `gen-map.mjs` las coloca con `stamp()`.
- Solo los árboles dan sombra. Bajo una copa o un tejado se puede pisar pero no labrar.
- Para probar con el mapa nuevo: `pnpm dev` y `http://localhost:5173/?new=1`.

**Pendientes conocidos:**
- Los objetos de un solo tile (arbustos, árboles bajos) siempre se dibujan bajo el jugador. Hace falta ordenar por profundidad según la fila; dejarlo para cuando haya NPCs o casas con puerta.
- Aún no hay ninguna casa en el mapa. El caso 3×3 con `over: 2` está cubierto por un test.
