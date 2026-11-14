# Presupuestos de rendimiento

Objetivo: Android de gama media de 2022 a 60 fps. Los benchmarks assertan la columna "portátil" con el factor de tolerancia; la columna "teléfono" se mide a mano al cerrar cada hito y se anota abajo.

Factor de tolerancia en `pnpm check`: 1.5× (evita rojos por ruido del portátil). En CI: 2×.

| Métrica | Portátil | Teléfono | Cómo se mide |
| --- | --- | --- | --- |
| Tick de sim (300 agentes, campos 64×64) | ≤ 4 ms | ≤ 10 ms | `pnpm bench` (`sim/tick.bench.ts`); overlay de debug |
| `updateFields` (olor + esporas, 64×64, doble buffer) | ≤ 0.6 ms | ≤ 1.5 ms | `fields.bench.ts` |
| `updateZombies` (300 agentes con spatial hash) | ≤ 1.5 ms | ≤ 4 ms | `zombies.bench.ts` |
| `evaluateTraps` (50 componentes) | ≤ 0.2 ms | ≤ 0.5 ms | `traps.bench.ts` |
| Snapshot (serializar a ArrayBuffer) | ≤ 0.5 ms | ≤ 1.5 ms | `snapshot.bench.ts` |
| Asignaciones por tick sostenidas | 0 B | 0 B | `pnpm bench:alloc` (1.000 ticks con `--expose-gc`) |
| Frame de render | — | ≤ 8 ms | Overlay de debug |
| Draw calls por frame | — | ≤ 40 | Overlay de debug |
| Memoria total | — | ≤ 200 MB | Chrome remoto / Web Inspector |
| Arranque hasta primer frame jugable | ≤ 1.5 s | ≤ 3 s | `tests/smoke` mide `performance.now()` |
| Tamaño del paquete | — | ≤ 60 MB | CI al construir |
| Guardado completo (serializar + escribir) | ≤ 50 ms | ≤ 150 ms | `save.bench.ts` |

Regla: una métrica que empeora más de un 20 % entre hitos es un bug prioritario, aunque siga dentro de presupuesto.

## Mediciones en teléfono

| Fecha | Commit | Dispositivo | Tick ms (p50 / p95) | Render ms | Draw calls | Memoria | Notas |
| --- | --- | --- | --- | --- | --- | --- | --- |
| | | | | | | | |
