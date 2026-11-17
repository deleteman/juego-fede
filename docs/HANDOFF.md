# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** 2.6a Combate cuerpo a cuerpo (f121d07). Armas por propiedades en `content/data/weapons/` (pala, hacha, tirachinas, petardo) y `config/combat.json`. Comando `attack {weapon, x, y}` en `systems/combat-commands.ts`; `updateCombat` (tras movement) recupera la resistencia y levanta a los inmovilizados. `ZSTATE.stunned/down` + `AgentTable.hold`; guardado v14. Crónica `combat.*`. Antes, 402ac1f: Kenney Particle Pack a 64 px en `game/public/assets/kenney-particles/` y su diccionario en `docs/particulas.md`.

**Siguiente:** 2.6b `throw` y `dodge`: tirachinas (golpe `light` a distancia + ruido en el impacto que distrae) y petardo (lanzado, ruido alto, sin daño; el test «matar con petardo suena» cierra el criterio del plan); esquive = impulso corto con invulnerabilidad breve. Luego 2.6c (agarrón, exposición, heridas) y 2.6d (input y efectos en game).

**Plan de 2.6 acordado:** entregas a–d; kit fijo sin inventario (el arma va en el comando, como `crop` en `plant`); empezar cada entrega con su plan corto.

**Decisiones vigentes:**
- Contundente aturde y empuja; a un aturdido lo derriba. Cortante derriba. Cualquier golpe a un derribado lo remata (`removeAgent`). `light` aturde; `none` no toca.
- Objetivo: el zombie al alcance del jugador más cercano al punto apuntado; pasada O(n) por comando (la rejilla es del tick anterior).
- El remate y `combat.rose` llevan como causa el derribo, guardado en `memC` mientras está en el suelo. Al levantarse va a `investigate` hacia el jugador.
- Fallar (sin objetivo, sin aliento, cooldown) se rechaza sin gastar nada.
- Durabilidad fuera a propósito: no tiene verbo hasta que haya reparación (Mecánica).
- Antes de un efecto diegético, buscar la textura en `docs/particulas.md` (regla en `rules/game.md`).
- Siguen de antes: sombras atadas a cada objeto, nunca `terrain.shade`; `spreadChance` 0,08 pendiente del OK de Fernando.

**Pendientes conocidos:**
- Game aún no conoce `stunned`/`down`: `agents-view.ts` los pinta en blanco (fallback). Lo resuelve 2.6d.
- La pala (ruido 0,4) atrae a los errantes cercanos; es lo que dice el GDD («bajo»), pero vigilarlo al jugar.
- `serialize.ts` está en 300 líneas: el próximo bloque obliga a sacar algo a `serialize-*.ts`.
- La baseline de `tick.bench.ts` sigue vieja (+4700 %): regrabarla. `bench:alloc` no tiene escenarios de combate, incendio ni charcos.
- Riesgo de estación sin hordas por sporeLure; chapoteo sin audio; ondas de zombies asociadas por fila; smoke `boot` ruidoso con la máquina cargada.
- Siguen de antes: 0 monedas al empezar; árboles que no se queman del todo; iconos provisionales; nodo sin sprite; sin colisión con muros; niebla, sal y nieve; silbar de noche sin botón.
