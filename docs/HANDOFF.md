# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** 2.6e2 hacha y leña (3a05044 sim y content, b6f42fb game), y con ella queda cerrada 2.6e. Con el hacha frente a un árbol en pie, el botón ofrece «Talar» (`CONTEXT.chop`). Cada golpe suma a `world.trees.chopped` y suena con el `noise` del arma. Los árboles aguantan según `structure.fell.hits`: los grandes 4, los pequeños 3, el arbusto 2. Al último golpe se emite `tree.felled` y quedan `fell.qty` de `firewood` en el suelo de la base. Las capas que cambian al talar (blocked, sombra, evaporación, despejado) se sacan con `treeLayers(world.trees, content)`, una caché por mundo que se rehace desde content y `chopped`; nunca leas `content.terrain.blocked` ni `.shade` en la sim. Guardado v19. En game, `render/tree-view.ts` sacude el árbol, quita sus tiles según `GROUND_FLAG.felled` y repinta las sombras; el *puff* y las astillas están en `combat-fx.ts`.

**Siguiente:** 2.7 Render de agentes y noche: agentes con pool, un pase de dibujo y sombra de silueta; noche con tinte y luces; efectos de los verbos anteriores al pilar. Hecho cuando el overlay da draw calls dentro de presupuesto con 300 agentes.

**Decisiones vigentes:**
- La herramienta viaja en el comando; la sim no guarda qué se lleva en la mano. Cada herramienta hace solo sus verbos.
- Talar es un hachazo por pulsación, sin cola ni duración. Lo talado no vuelve a crecer y la vida del árbol no se regenera.
- Con el tirachinas o el petardo no se hace ninguna labor; con el hacha solo se tala.
- Un zombie al alcance del arma cuerpo a cuerpo en mano gana a la labor («Golpear»), también con el hacha frente a un árbol.
- `noise` de un arma = ruido donde cae o golpea; quien lanza no suena. Agarrado se rechaza todo menos `struggle`.
- Los efectos salen de eventos (cola de combat-queue, que ahora incluye `tree.*`) o del snapshot; game nunca deduce qué pasó.

**Pendientes conocidos:**
- La sacudida, el *puff* y las astillas no se han revisado en capturas: ajustarlos a ojo en el teléfono.
- La pila de un tile talado se dibuja siempre como leña, aunque luego se deje allí otra cosa.
- La leña aún no sirve para nada: no alimenta estufas ni recetas.
- Sigue sin haber colisiones: el jugador atraviesa troncos, en pie o talados.
- No hay aviso diegético cuando se rechaza un verbo por la herramienta (solo llega con comandos de fuera de la UI).
- La baseline de bench está vieja (avisos de +40 % a +4.000 % sin cambios reales): regrabarla. `bench:alloc` no tiene escenarios de combate ni de tala.
- Siguen de antes: el labrado recién hecho no tiene surcos; la granja atrae demasiados agarrones; el petardo no tiene mecha; nada choca con muros; hay riesgo de que una estación pase sin hordas; se empieza con 0 monedas; no hay botón para silbar de noche.
