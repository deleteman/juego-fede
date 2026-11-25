---
paths:
  - "**/*.test.ts"
  - "**/*.bench.ts"
  - "tests/**"
---
# Reglas de testing

- Vitest. `describe('<sistema>')`, casos `it('<hace X> cuando <Y>')`. Un archivo de test por archivo de código.
- Estado mínimo con builders (`tests/builders.ts`): `worldWith({ zombies: 3, season: 'winter' })`. Prohibidos los fixtures JSON grandes.
- Determinismo por sistema: `expect(hashWorld(runTicks(seed, 1000))).toBe(GOLDEN)`. Si cambia el golden, el commit explica por qué.
- Simulación larga en `tests/sim/*.sim.test.ts`: 100 días con jugador scripteado (`tests/sim/scripted-player.ts`) y la lista de invariantes de `tests/sim/invariants.ts`. Un invariante nuevo por cada bug sistémico encontrado.
- Propiedades con fast-check: economía (precios > 0, stock se conserva), campos (no negativos, decaen a 0), serialización (ida y vuelta idéntica).
- Golden de la Crónica: snapshot de texto de un seed conocido. Se actualiza solo con intención, nunca con `-u` a ciegas.
- Benchmarks en `*.bench.ts`; `pnpm bench:check` compara cada uno con su fila de `docs/PERF-BUDGETS.md` (columna "Cómo se mide" con el nombre del archivo) × tolerancia. Bench sin fila = rojo. Sin asserts de tiempo en tests unitarios.
- Smoke con Playwright en `tests/smoke`: el build arranca, sin errores de consola, dibuja el primer frame, pasa un día.
- Reporter `dot` siempre; ante un fallo, leer solo el fallo. No imprimir estados enteros en los asserts: usar `hashWorld` o campos concretos.
- Un test rojo nunca se arregla tocando el test salvo que el test estuviera mal; en ese caso la explicación va en el commit.
- Tests lentos (> 2 s) se marcan y van a `pnpm test:sim`, no a `pnpm test`.
- Benchmarks con la API de Vitest 5: `test('x', async ({ bench }) => { await bench('y', fn).run(); })`; `bench` ya no se importa.
- Fija las tolerancias estadísticas midiendo la dispersión con muchos seeds y deja el margen en ≈3σ; nunca a ojo.
- Al añadir un bloque al final del guardado, actualiza los tests de migración que recortan los bloques finales (`serialize-*.test.ts`).
- Compara con `toBeCloseTo` cualquier valor leído de un `Float32Array`.
- Antes de atribuir a un cambio un fallo de smoke medido en reloj real, repítelo dos veces en reposo, con el cambio y sin él.
- En los tests de `game`, comprueba que existen los archivos de `public/` con `import.meta.glob`; `game` no tiene tipos de node.
- Coloca al jugador de las capturas de orden solapando el objeto, con los pies a ±2 px de su base; a una casilla no prueba nada. (capturas 2.7e2c)
- Pasa a `page.evaluate` un string, no una función, en los scripts que corre `pnpm probe`: tsx mete `__name` y el navegador no lo conoce. (probe 2.7e2c)
- Coloca al jugador de las capturas con un guardado inyectado en IndexedDB (`barbecho`/`saves`/`current`); nunca caminando con teclas. (capturas 2.7e2d)
- Escribe como `.mts` los probes con `await` de nivel superior y carga Playwright con `createRequire` anclado en tests/smoke. (probe 2.7e2d)
- Ante una subida de `bench:alloc`, compara primero el número de eventos; el literal de cada `emit` se atribuye a quien emite. (alloc 2.7e2d)
