---
paths:
  - "packages/game/**"
---
# Reglas del cliente Phaser

- Phaser dibuja e interpreta input; ninguna regla de juego vive aquí. Si una condición de juego aparece en `game`, se mueve a `sim` y aquí queda solo la lectura del snapshot.
- Render con el canvas a 480×270 escalado con `Scale.FIT` y nearest (`pixelArt: true`, `roundPixels: true`, CSS `image-rendering: pixelated`); la UI también vive a 480×270. No cambiar la resolución base sin ADR.
- Un atlas por capa (suelo, agentes, objetos, UI). Pools para sprites, textos y partículas; nunca `create`/`destroy` por frame.
- Puente (`src/bridge`): recibe snapshots como `ArrayBuffer` a 10 Hz e interpola; envía comandos tipados (`src/bridge/commands.ts`). Nada de JSON por frame.
- Escenas: `Boot`, `Preload`, `World`, `UI` (overlay). El estado de la UI es un objeto plano; los callbacks solo despachan comandos.
- Controles táctiles propios en `src/input`: joystick con zona muerta, botón contextual grande, swipe para esquivar, toque rápido para agarrón y vínculo. Sin addons de input.
- Overlay de debug (tecla F3 o tres dedos): fps, ms de render, ms de tick, agentes, draw calls, memoria. Siempre disponible en builds de desarrollo.
- Pilar «todo responde al tacto»: cada interacción con un sistema (pisar, labrar, regar, quemar, encalar, golpear) lleva su efecto de partículas o marca diegética en el sitio, con pool en `src/render/fx` y disparado por eventos del snapshot, nunca por lógica de juego en `game`. Una tarea que añade una interacción no está hecha sin su efecto.
- Antes de crear un efecto diegético, busca su textura en `docs/particulas.md` (Kenney Particle Pack en `public/assets/kenney-particles/`); dibuja a mano solo si ninguna sirve.
- Shaders solo en `src/render/shaders`, solo para noche y luces. Nada de lógica en shaders.
- Textos visibles desde `content/text`; ningún string de juego en código.
- Todo texto de UI de largo variable se sujeta dentro de los 480×270 base al cambiar (centrado si cabe, pegado al margen si no).
- Audio por `src/audio` (capa propia sobre WebAudio): desbloqueo con el primer toque, pools de fuentes, ducking. No llamar a WebAudio directamente desde escenas.
- Cada escena tiene un smoke en `tests/smoke` que la abre y comprueba que no hay errores de consola.
- La orientación la pide cada escena con `app.orientation.set()` al arrancar: World en horizontal; el menú puede ir en vertical.
- Si en un tile caben varias acciones, el botón contextual abre un menú para elegir; nunca prioriza una en silencio.
- Todo lo que se dibuja sobre el suelo proyecta sombra (objetos del mapa, edificios, jugador, agentes, NPCs) con su propia silueta, la misma luz y la misma opacidad (`render/shadows.ts`). Un sprite nuevo sin sombra no está hecho.
- Ata cada sombra visible a la silueta de su objeto; nunca pintes un campo difuso de la sim (`terrain.shade`) como sombra.
- Pinta lo que ocupa casillas contiguas (charcos, manchas) como una sola forma, sin huecos entre vecinos ni en el centro de un 2×2.
- Varía por casilla lo que se repite en el suelo con un hash estable del tile; nunca repitas una forma idéntica en rejilla.
- Antes de fijar la curva visual de un campo de la sim, mide con un probe el rango que alcanza tras el evento y comprueba que el primer nivel ya se ve.
- Llama a `setFilter` de una CanvasTexture después de cada `refresh()`; con `pixelArt`, la subida la devuelve a nearest.
- Haz las siluetas en un lienzo con `globalCompositeOperation = 'source-in'`; el `setTintFill` de esta versión de Phaser no admite color.
