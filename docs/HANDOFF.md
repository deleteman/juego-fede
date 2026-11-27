# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** 3.0 Banco de trabajo, en tres entregas.
- 3.0a (2c2249f): la sim mide al emitir cada ruido su alcance en 32 rumbos (hasta donde lo oye un errante, con muros y lluvia), y el render dibuja una onda que se para ahí.
- 3.0b (9de82ec): el banco está en (13,4) con cuatro recetas: leña → tablas o estacas, chatarra → bisagras o clavos. El buhonero vende chatarra. Mientras trabaja suena cada 20 ticks; la Crónica cuenta que un errante acude. Serrín y astillas al serrar; chispas sobre la noche al martillar.
- 3.0c (4e52651): chip de coste (`ui/cost` + `ui/cost-chip`) en las filas de receta (atenuadas si no alcanza) y en «Levantar · 🪵 1/2» (`siteNeed` en la sim).

**Siguiente:** que Fernando lo pruebe en el teléfono (APK). Luego, 3.1 Grafo de componentes: antes de implementar, un ADR del modelo de nodos, puertos y energía.

**Decisiones vigentes:**
- Todo lo que emite al campo de sonido lleva su onda calculada por la sim (regla en `learned.md`). Una fuente nueva solo tiene que llamar a `emitSound`; la onda sale sola.
- Los costes se muestran solo con el chip, con lo que hay en la mochila, que es de donde gastan estaciones y obras.
- Todas las recetas se conocen desde el principio.
- Una estación suena si tiene `noise` en content, y su efecto depende de `recipe.work` (saw o hammer).
- Capturas: inyectar un guardado en IndexedDB (`barbecho`/`saves`/`current`) con `serialize` desde el probe, y que un subagente las revise.

**Pendientes conocidos:**
- Desbloquear recetas encontrando un plano en una ruina (el verbo) queda para cuando haya ruinas con botín.
- Lugares, refugio, procesado y comercio siguen midiendo el alcance a la esquina del lugar, no al centro de su tile.
- A escala real, la sierra del sprite del banco se lee como una losa gris.
- El silbido conserva sus ondas pequeñas de adorno además de la onda de alcance; sobran si Fernando lo ve redundante.
- updateFields: +28 % frente a la baseline (0,056 ms de 0,6 ms de presupuesto), por medir el alcance de cada ruido.
- La flecha de la mirada (2.8b) aún no la ha validado Fernando en el teléfono.
- Siguen igual que tras 2.8: el pico del tick con horda sin medir, sin pathfinding, el fuego no quema la casa y el jugador tiene un solo sprite.
