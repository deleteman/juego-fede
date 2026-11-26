# Presupuestos de rendimiento

Objetivo: Android de gama media de 2022 a 60 fps. Los benchmarks assertan la columna "portátil" con el factor de tolerancia; la columna "teléfono" se mide a mano al cerrar cada hito y se anota abajo.

Factor de tolerancia en `pnpm check`: 1.5× (evita rojos por ruido del portátil). En CI: 2×.

| Métrica | Portátil | Teléfono | Cómo se mide |
| --- | --- | --- | --- |
| Tick de sim (300 agentes, campos 64×64) | ≤ 4 ms | ≤ 10 ms | `pnpm bench` (`sim/tick.bench.ts`); overlay de debug |
| `updateFields` (olor + esporas, 64×64, doble buffer) | ≤ 0.6 ms | ≤ 1.5 ms | `fields.bench.ts` |
| `updateZombies` (300 agentes con spatial hash) | ≤ 1.5 ms | ≤ 4 ms | `zombies.bench.ts` |
| `updateFarm` (pasada horaria sobre 64×64, todo sembrado) | ≤ 0.3 ms | ≤ 0.8 ms | `farm.bench.ts` |
| Tabla de agentes (1.000: integrar + 100 bajas + 100 altas) | ≤ 0.1 ms | ≤ 0.25 ms | `agents.bench.ts` |
| Rejilla espacial (1.000 agentes: rebuild + 1.000 consultas r=3) | ≤ 0.5 ms | ≤ 1.25 ms | `spatial-hash.bench.ts` |
| `evaluateTraps` (50 componentes) | ≤ 0.2 ms | ≤ 0.5 ms | `traps.bench.ts` |
| Snapshot (serializar a ArrayBuffer) | ≤ 0.5 ms | ≤ 1.5 ms | `snapshot.bench.ts` |
| Asignaciones por tick sostenidas | 0 objetos (≤ 250 B por hora de juego de doubles encajados por V8) | igual | `pnpm bench:alloc` (perfil de muestreo de heap, 120.000 ticks tras 720.000 de calentamiento, dos escenarios: jugador lejos, ≤ 250 B/hora; jugador al alcance, ≤ 384 B de sim por evento) |
| Frame de render | — | ≤ 8 ms | Overlay de debug |
| Draw calls por frame | — | ≤ 40 | Overlay de debug |
| Memoria total | — | ≤ 200 MB | Chrome remoto / Web Inspector |
| Arranque hasta primer frame jugable | ≤ 1.5 s | ≤ 3 s | `tests/smoke` mide `performance.now()` |
| Tamaño del paquete | — | ≤ 60 MB | CI al construir |
| Guardado completo (serializar + escribir) | ≤ 50 ms | ≤ 150 ms | `save.bench.ts` |

Regla: una métrica que empeora más de un 20 % entre hitos es un bug prioritario, aunque siga dentro de presupuesto.

## Baselines de portátil

`pnpm bench:baseline` la guarda en `.bench/last.json` (sin versionar). Se regraba al cerrar cada hito.

| Fecha | Commit | Tick | Zombies | Campos | Granja | Snapshot | Rejilla | Agentes | Notas |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-11-26 | 2.8 | 0.645 ms | 0.350 ms | 0.045 ms | 0.047 ms | 0.034 ms | 0.090 ms | 8.6 µs | Sustituye a la de la fase 0 (tick casi vacío: avisos de +7000 %). alloc: lejos 181 B/hora, al alcance 309 B por evento |

## Mediciones en teléfono

| Fecha | Commit | Dispositivo | Tick ms (p50 / p95) | Render ms | Draw calls | Memoria | Notas |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-11-14 | b567eed | 24094RAD4G (Android 16) | 0.04 / 0.60 | 1.80 | 5 | 22 MB | Hito 0: solo jugador, sin agentes. fps p50 60 · frame p95 16.64 ms · 2402×1080. Tick: p50 de medias por segundo / p95 de máximos por segundo; render p95 |
| 2026-11-26 | 26ab97b | 24094RAD4G (Android 16) | 1.17 / 6.00 | 11.70 | 32 | 42 MB | 2.8: noche con horda y petardo. fps p50 60 · frame p95 16.64 ms · 2402×1080. Render p95 por encima de 8 ms (sin dejar caer frames); causa sin medir |
| 2026-11-26 | f1eb105 | 24094RAD4G (Android 16) | 1.51 / 11.90 | 11.60 | 40 | 45 MB | 2.8, noche con horda. Desglose p50/p95: World 7.40/9.20 · UI 0.90/1.40 · resto 1.00/1.20 ms · 0 subidas a GPU. Tick p95 y render p95 fuera de presupuesto |
| 2026-11-26 | 44a360b | 24094RAD4G (Android 16) | 1.50 / 5.60 | 8.10 | 28 | 42 MB | 2.8, noche con horda, tras el descarte por cámara. Desglose p50/p95: World 5.60/6.40 · UI 0.90/1.10 · resto 0.30/1.10 ms · 0 subidas. World p95 −30 % (9.20 → 6.40) |

## Mediciones headless (Chromium + SwiftShader)

Orientativas: sirven para comparar draw calls entre versiones, no ms. `?zombies=N` (devTools) con la cámara alejada hasta ver el mapa entero.

| Fecha | Commit | Agentes en pantalla | Draw calls | Render ms | Notas |
| --- | --- | --- | --- | --- | --- |
| 2026-11-18 | 1aad8e4 | 306 | 13 | 1.1 | Antes de 2.7a: zombies como rectángulos en un `Graphics` |
| 2026-11-18 | 2.7a | 306 / 506 | 11 / 11 | 1.5 / 1.4 | Pool de sprites de la hoja + sombra de silueta; las draw calls no crecen con los agentes |
| 2026-11-18 | 2.7b | seed 7, noche cerrada, cámara normal | 11 (antes 11) | — | Tinte de noche en shader con 2 luces: el quad sustituye al rectángulo, sin pase extra |
| 2026-11-26 | 2.8 | seed 7, partida nueva, CPU ×8 (CDP) | 9 | World 4.3/5.5 → 2.6/3.5 (p50/p95) | Descarte por cámara de troncos (por trozos de 8×8) y zombies: 756 → 185 objetos visibles |
