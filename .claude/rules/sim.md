---
paths:
  - "packages/sim/**"
---
# Reglas de la simulación

- Pura: sin DOM, Phaser, `Date`, `Math.random`, `setTimeout`, `fetch`, `console`. Logs por `ctx.log`, azar por `ctx.rng`, tiempo por `world.tick`.
- Un sistema = `export function updateX(world: World, ctx: TickCtx): void` en `src/systems/x.ts`. Sin clases para entidades ni sistemas.
- Orden de sistemas fijo en `src/tick.ts`; si cambia, comentar por qué en el mismo commit.
- Entidades en struct of arrays: una tabla por tipo de agente con `Float32Array`/`Int32Array`/`Uint8Array` por campo e índices estables. Borrar = swap-remove con remap de ids.
- Campos (olor, esporas, luz, calor de fama): `Float32Array` con doble buffer; celda = 4×4 tiles; cero `new` dentro del tick.
- Azar: `ctx.rng.for('zombies')` da la secuencia del sistema; añadir un sistema no cambia los resultados de los demás.
- Eventos: `ctx.emit({ type, actors, cause })` en todo cambio observable; `cause` = id del evento que lo provocó. La Crónica y los tests leen esto.
- Contenido solo desde `ctx.content` (congelado). Ninguna constante de balance en código: si un número se puede querer ajustar, va a content.
- Comandos del jugador se aplican al inicio del tick desde una cola; nunca mutar el estado desde fuera del tick.
- Serialización: `serialize(world)`/`deserialize(buf)` versionados; cada campo nuevo sube `SCHEMA_VERSION` y añade su migración y su test de ida y vuelta.
- Complejidad por tick: O(agentes) u O(celdas). Vecinos siempre por `core/spatial-hash.ts`; nada O(n²).
- Test obligatorio por sistema: casos unitarios con builders de `tests/builders.ts` + determinismo (mismo seed ⇒ mismo `hashWorld` a 1.000 ticks).
- En bucles por agente, pasa a las funciones filas, enteros o arrays (`queryNear`, `loudestFrom`, `wallsBetweenTiles`) y devuelve por `out`; nunca doubles sueltos, `Math.hypot` ni `rng.nextFloat()`: V8 los encaja en cada llamada. `pnpm bench:alloc` lo detecta. (reincidente: 2.2 y 2.3)
- En pasadas por casilla: copia typed arrays a mano (no `TypedArray.prototype.set`), recorta con `Math.min/max` (no ternarios entre un double y un número de content), lee `terrain.*` desde typed arrays precalculados y tira de `rng.nextU32()` una vez por decisión, no por casilla; los cuatro encajan doubles. (micelio 2.5a)
- Hot paths (`fields`, `zombies`, `spatial-hash`, `traps`) llevan `*.bench.ts` con presupuesto de `docs/PERF-BUDGETS.md`.
- La API pública es `src/index.ts`: `createWorld`, `tick`, `applyCommand`, `snapshot`, `serialize`, `deserialize`. `game` y `tools` no importan nada más.
- Decide los umbrales comparando con el valor ya guardado en el `Float32Array`, no con el double recién calculado: así sim, snapshot y chapoteo coinciden. (charco en minDepth 2.5c1)
- Al alzar algo sólido sobre casillas transitables, saca en ese mismo tick a la casilla libre más cercana a quien esté encima (jugador y agentes). (atrapados 2.7e2b)
- Aplica cada colisión nueva del jugador a todos los agentes que se mueven, en el mismo cambio. (zombies 2.7e2b)
- Pasa por `apartBySite` toda interacción entre el jugador y un agente (golpe, botón, agarrón nuevo); nada atraviesa un muro alzado. (golpe 2.7e2d)
- Barre a pasos de 1/16 de tile cualquier movimiento más largo que la huella sólida más fina; un paso de 0,4 tiles salta huellas de 6 px. (túnel 2.7e2d)
- Saca las ramas raras de un bucle por agente a una función aparte que lea y escriba un Float64Array de trabajo; un bucle grande pasa el presupuesto de inlining de V8 y el rng encaja sus uint32. (collide 2.7e2d)
