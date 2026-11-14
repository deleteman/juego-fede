---
name: newsystem
description: Crea un sistema nuevo de la simulación con su esqueleto, su test unitario, su test de determinismo, su bench si es hot path y su entrada en el orden de tick. Usar cuando una tarea pide añadir un sistema a packages/sim.
---

# /newsystem <nombre> — un sistema de sim completo

## Antes de escribir

1. Lee `.claude/rules/sim.md` y la sección del GDD que describe el sistema (buscar con Grep en `docs/gdd.md`, no leer el archivo entero).
2. Propón en ≤10 líneas: qué estado añade a `World` (campos SoA o rejillas), qué comandos acepta, qué eventos emite y con qué causa, qué otros sistemas toca (mínimo dos, por diseño), y si es hot path. Espera el OK.

## Qué se crea

- `packages/sim/src/systems/<nombre>.ts` con `update<Nombre>(world, ctx)` y nada más exportado salvo tipos.
- Campos nuevos en `World` con su serialización, `SCHEMA_VERSION` subido y migración.
- Contenido: esquema zod y un JSON de ejemplo si el sistema tiene balance.
- `packages/sim/src/systems/<nombre>.test.ts`: casos unitarios con builders + test de determinismo con golden.
- `packages/sim/src/systems/<nombre>.bench.ts` si es hot path, con presupuesto añadido a `docs/PERF-BUDGETS.md`.
- Entrada en `src/tick.ts` en su posición, con una línea de comentario sobre por qué va ahí.
- Plantillas de la Crónica para sus eventos en `src/chronicle/templates/<nombre>.ts`.
- Un invariante en `tests/sim/invariants.ts` si el sistema puede degenerar (crecer sin límite, bloquearse).

## Cierre

`pnpm check` y `pnpm test:sim` en verde; `/day100` con un seed para leer qué hace el sistema en la Crónica; commit `feat(sim): <nombre>`.
