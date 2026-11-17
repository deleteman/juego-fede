# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** 2.5c2 Leer el suelo en el render (ebdf95d + correcciones b1b8e0c); con ella 2.5c queda entera. `render/soil-view.ts`: humedad como textura de 64×64 (un píxel por tile, filtro lineal, escalada ×16) y charcos opacos en un Graphics (`puddle-shape.ts`: variados por hash, unidos sin huecos). `render/shadows.ts`: cada objeto, edificio y el jugador proyectan su silueta, fija; los zombies, sombra de contacto provisional. `render/fx/water-fx.ts` + `water-diff.ts` (puro, con tests): onda y gotas al entrar en un charco (jugador y zombies) y 8 huellas mojadas al salir. Curvas y tamaños en `render/soil-read.ts`.

**Siguiente:** 2.6 Combate básico: pala, hacha, tirachinas y petardos con propiedades; derribar y rematar, esquive y agarrón; comandos `attack`, `dodge` y `throw`. Es grande, así que conviene partirlo en entregas (2.6a…) en el plan inicial.

**Decisiones vigentes:**
- `terrain.shade` ya no se pinta: Fernando quiere sombras atadas a cada objeto, no una penumbra. Sombra fija (no sigue al sol) y todo lo que se dibuja la lleva (rules/game.md); 2.7 hereda agentes y NPCs.
- La humedad oscurece con una raíz a partir de la humedad de base (nivel 3 de 8 = 0). Tras una lluvia, el seed 7 solo sube a los niveles 4–5; con una curva lineal no se notaba.
- Los Shapes del pool (charcos, ondas) se escalan con `setScale` sobre una geometría fija; `setSize` rehace el trazado y asigna. Las ondas compensan el trazo con `1/escala`.
- La onda sale al cambiar de tile hacia una casilla con charco, igual que el chapoteo de la sim (`floor` de la posición).
- Con el seed 7 y el jugador quieto llueve el día 1 de 9 a 19 h, y la hondonada de (13,3) se encharca a las 13 h y dura hasta el día 4.
- Combustible y propagación: siguen como en 2.5b1. `spreadChance` 0,08 sigue pendiente del OK de Fernando.

**Pendientes conocidos:**
- Riesgo: un solo nodo de micelio cerca del jugador puede dejar una estación sin hordas (sporeLure); vigilarlo en `pnpm days`.
- El chapoteo no suena en `src/audio`: solo existe en el campo de sonido (como el fuego).
- Las ondas de los zombies se asocian por fila del snapshot: si un zombie desaparece y otro ocupa su fila, en el peor caso sobra o falta una onda.
- La baseline de `tick.bench.ts` es vieja (+3500 %): regrabarla. `pnpm bench:alloc` no tiene escenarios con incendio ni con charcos.
- El smoke `boot` mide el primer frame en reloj real: con la máquina cargada pasa de 2,25 s (ruido, no regresión: 650–860 ms en reposo).
- En esta sesión la shell perdió nvm; `PATH=$HOME/.nvm/versions/node/v22.19.0/bin:$PATH` lo arregla.
- Siguen de antes: 0 monedas al empezar; los árboles no se queman del todo; iconos provisionales de cal y cerillas; el nodo sin sprite propio; sin colisión con muros; niebla, sal y nieve; silbar de noche sin botón.
