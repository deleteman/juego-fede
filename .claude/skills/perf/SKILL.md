---
name: perf
description: Corre los benchmarks de los hot paths, los compara con los presupuestos y con la última medición guardada, y propone la optimización más barata si algo se pasa. Usar tras tocar fields, zombies, spatial-hash, traps o el bridge.
---

# /perf — benchmarks contra presupuesto

## Pasos

1. Ejecuta `pnpm bench:check` (compara con la baseline de `.bench/last.json` y con `docs/PERF-BUDGETS.md`).
2. Informa en una tabla corta: bench, medido, presupuesto, variación respecto al baseline. Solo filas que cambien más de un 10 % o superen presupuesto.
3. Comprueba asignaciones: `pnpm bench:alloc` corre 1.000 ticks con `--expose-gc` y mide el delta de heap. Un delta sostenido por tick es un bug, no una optimización pendiente.
4. Si algo se pasa de presupuesto, propón UNA optimización, la más barata primero, en este orden: evitar trabajo (early-out, dirty flags) → reducir resolución o frecuencia → cambiar estructura de datos → algoritmo. Nunca microoptimizar sin medir antes y después.
5. Si todo está dentro de presupuesto y la medición es en el portátil, recuérdalo en una línea: el presupuesto real es el del teléfono (`docs/PERF-BUDGETS.md`, columna "teléfono").
6. Al cerrar un hito, actualiza la baseline (`pnpm bench:baseline`, sobrescribe `.bench/last.json`) y anota fecha, commit y medias en `docs/PERF-BUDGETS.md`, sección «Baselines de portátil».
