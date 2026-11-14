---
name: day100
description: Corre la simulación larga headless (100 días por defecto) con uno o varios seeds, comprueba invariantes y resume la Crónica en pocas líneas. Usar tras tocar cualquier sistema de sim o antes de cerrar un hito.
---

# /day100 — simulación larga y lectura de la Crónica

Argumentos opcionales: `--days N` (100), `--seeds a,b,c` (7,11,13), `--player <script>` (`farmer`).

## Pasos

1. Ejecuta `pnpm days -- --days <N> --seed <s> --player <script> --summary` por cada seed. El script imprime un resumen compacto; no pidas la Crónica completa.
2. Ejecuta `pnpm test:sim`. Si un invariante falla, lee solo ese fallo y busca el primer evento de la Crónica que lo explique (`pnpm chronicle -- --seed <s> --grep <tipo>`).
3. Informa en este formato, sin más texto:
   - Seeds corridos y días.
   - Invariantes: verde o lista de los rotos con el evento causal.
   - Tres hechos del mundo por seed en frases de la Crónica (una horda, un cambio de facción o economía, una cosecha).
   - Tiempo medio de tick y máximo, comparado con el presupuesto de `docs/PERF-BUDGETS.md`.
4. Si algo es un bug: propón el test o invariante que lo habría cazado antes de proponer el arreglo.
5. Si la Crónica no puede explicar un cambio importante (un evento sin `cause` donde debería haberla), repórtalo como bug de diseño aunque los invariantes estén en verde.
