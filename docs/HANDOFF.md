# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** 2.8b Apuntado táctil. El alcance de granja y herramientas se mide al centro del tile, igual en los cuatro lados (9bacfc6; antes al oeste y al norte había que acercarse más). `aimTarget` (sim/core) engancha el botón a lo más cercano en un cono delante del jugador y lo mantiene mientras siga a su alcance con el mismo verbo y sin girarse más de 90°; con arma cuerpo a cuerpo engancha a un zombie y lo sigue (f046aa1). En el mundo: el marco sobre el objetivo (sigue al zombie interpolado), late al cambiar, y una flechita a los pies marca la mirada (4618655). Probe headless: el hacha engancha un árbol en la diagonal noreste, aguanta una deriva de 0,4 tiles y se suelta al mirar al oeste.

**Siguiente:** que Fernando lo pruebe en el teléfono (APK) y diga si la flecha de la mirada se lee; después, 3.0 Banco de trabajo (estación con recetas de piezas y ruido de serrar), y luego 3.1 Grafo de componentes (con un ADR del modelo de nodos, puertos y energía antes de implementar). Vallas y portera en 3.3b.

**Decisiones vigentes:**
- Toda distancia de alcance del jugador a un tile se mide al centro (`tx + 0.5`). Los tests ponen al jugador en el centro de su tile, nunca en coordenadas enteras.
- `app.target` es un punto en tiles (centro del tile o pies del zombie, con `agent`), no un índice de tile; también lleva la mirada (`fx`, `fy`).
- El cono, el giro que suelta el enganche y el seguimiento del zombie viven en `farm.aim` de content.
- Render p95 8.1 ms dentro de presupuesto (Fernando, 2.8). La baseline de bench vive en `.bench/last.json`; al cerrar un hito, `pnpm bench:baseline`.
- Lo fijo se descarta por trozos de 8×8 tiles; lo que se mueve, por frame (`cull.ts`). `windDir` es de dónde sopla. La posición de la sim es el punto de los pies.
- Capturas: inyectar un guardado en IndexedDB (`barbecho`/`saves`/`current`) con `serialize` desde el probe y que un subagente las revise.

**Pendientes conocidos:**
- La flecha de la mirada se ve del lado correcto, pero a escala real no se distingue la punta y puede pasar por una flor. Si Fernando no la lee: otro color, 5 px o un leve vaivén.
- Lugares, refugio, procesado y comercio siguen midiendo el alcance a la posición del lugar, no al centro de su tile.
- Siguen igual que tras 2.8:
  - Tick p95 con horda: pico intermitente sin medir.
  - Candidato de render si hace falta: las 8 capas de tilemap.
  - El charco de luz de la ventana es tan ancho como la casa, y la casa queda en la esquina (0,0).
  - Sin pathfinding: los zombies se agolpan ante ventana y puerta. El fuego no quema la casa.
  - El jugador tiene un solo sprite.
  - Labrado sin surcos; el petardo no tiene mecha; nadie deposita esporas.
