# Barbecho — guía para Claude Code

Juego cozy de granja, exploración y facciones quince años después de un apocalipsis zombie. Pixel art, móvil.
Stack: TypeScript estricto, Phaser (render e input), Capacitor (iOS/Android), pnpm workspaces.
Diseño en `docs/gdd.md`, especificación técnica en `docs/tecnica.md`, plan por tareas en `docs/plan.md`: NO leerlos enteros; buscar la sección que toque con Grep.

## Pilares (deciden cualquier duda de diseño)
1. El apocalipsis ya pasó: los zombies son clima, no terror.
2. Todo deja huella: cada acción alimenta sistemas visibles en el mapa.
3. Cuidar es progresar: el poder viene de producir y dar, no de matar.
4. Todo responde al tacto: cada interacción con un sistema tiene feedback diegético (partículas, ondas, huellas) en el mundo, no en la UI.

Transversal: cero misiones escritas; todo desbloqueo es un verbo, no un número; cada sistema toca al menos a otros dos.

## Mapa del repo
- `packages/sim` — simulación pura. Sin DOM, Phaser, Date, Math.random, setTimeout, fetch.
- `packages/game` — Phaser: escenas, render, input, UI, puente con el worker. Sin reglas de juego.
- `packages/content` — JSON + esquemas zod → bundle tipado congelado. Aquí vive el balance y el texto.
- `packages/tools` — scripts headless: run-days, dump-chronicle, balance-report, hooks.
- `tests/sim` simulación larga e invariantes · `tests/smoke` Playwright.
- `docs/` — gdd.md, tecnica.md, plan.md, PRIMER-PROMPT.md, adr/, PERF-BUDGETS.md, LEARNINGS.md.
Reglas específicas por carpeta en `.claude/rules/` (se cargan solas al tocar esos paths). Reglas aprendidas: `.claude/rules/learned.md`.

## Comandos
- `pnpm check` → typecheck + lint + unit + bench con tolerancia, salida compacta. Antes de dar algo por hecho.
- `pnpm test` → `vitest run --reporter=dot`
- `pnpm test:sim` → 100 días con jugador scripteado + invariantes
- `pnpm bench` → benchmarks con presupuestos de `docs/PERF-BUDGETS.md`
- `pnpm days -- --days 30 --seed 7` → N días headless, imprime la Crónica resumida
- `pnpm content:check` / `pnpm content:build` → valida y compila el contenido
- `pnpm dev` → juego en navegador · `pnpm build` · `pnpm mobile:sync` · `pnpm mobile:android` · `pnpm mobile:ios`

## Arquitectura en una pantalla
- Tick fijo 10 Hz en un Web Worker; render a 60 fps interpola. Escala de tiempo = parámetro de content.
- Determinista: todo azar pasa por `sim/core/rng.ts` (xoshiro128**), una secuencia por sistema. Mismo seed + mismos comandos = mismo hash.
- Estado: struct of arrays (typed arrays) para agentes; campos (olor, esporas, luz) en `Float32Array` con doble buffer.
- Sistemas = `updateX(world, ctx)`: funciones puras que mutan el estado in place y emiten eventos; orden fijo en `sim/tick.ts`.
- Eventos con `cause` → Crónica. Si la Crónica no puede explicar un cambio, hay un bug o un diseño roto.
- Contenido inmutable (bundle congelado) separado del estado mutable (serializado con versión y migraciones).
- Dos escalas: región activa con agentes; regiones lejanas como agregados; freeze/thaw al cambiar.
- Puente: comandos tipados hacia el worker, snapshots en `ArrayBuffer` transferible hacia el render. Nunca objetos por frame.
- Decisiones de arquitectura → ADR en `docs/adr/` (plantilla en `docs/adr/README.md`) antes de implementar.

## Cómo trabajar (eficiencia de contexto)
- Tocar más de 2 archivos o crear un sistema: plan en ≤10 líneas (qué, dónde, cómo se prueba) y esperar OK.
- Buscar con Grep/Glob y leer por rangos. No leer archivos enteros de más de 300 líneas, ni `dist/`, atlases, PNG, lockfiles.
- Archivos pequeños: un sistema por archivo, menos de 300 líneas; si crece, dividir antes de seguir.
- Comandos con salida compacta (reporter dot, scripts de `tools/` que resumen). Nunca volcar logs enteros; ante un fallo, leer solo el fallo.
- Lecturas amplias (auditar, buscar en muchos archivos, revisar un PR) → subagente que devuelve solo la conclusión.
- No repetir contenido de archivos en la respuesta: referenciar `ruta:línea`. Respuestas cortas; el diff habla.
- Al cambiar de tema: `/clear`. Antes de compactar: `/compact focus on <tema actual>`.
- Una tarea = un hito o parte de uno. No abrir frentes nuevos sin cerrar el actual.

## Definición de hecho
1. `pnpm check` en verde.
2. Tests del sistema tocado (nuevos si el sistema es nuevo): unitarios + determinismo.
3. Si toca `sim`: `pnpm test:sim` en verde y la Crónica explica el cambio.
4. Si toca un hot path: bench dentro de presupuesto; si mejora o empeora, anotarlo en el commit.
5. Commit pequeño con Conventional Commits (`feat(sim): …`, `fix(game): …`, `content: …`).
6. Si hubo correcciones de Fernando en la tarea: `/retro` antes de cerrar.

## Aprendizaje recurrente
- Cada corrección o preferencia de Fernando se convierte en UNA regla imperativa de una línea (qué hacer, no qué pasó) con `/retro`.
- Destino: específica de carpeta → su rule file; general → `.claude/rules/learned.md` (máx. 40 líneas); historia larga → `docs/LEARNINGS.md`.
- Antes de empezar una tarea parecida a otra ya hecha: leer `learned.md` y el rule file de la carpeta.
- Una regla que falla por segunda vez se marca `(reincidente)` y obliga a proponer un hook, un test o una regla de ESLint que la haga imposible.

## No hacer
- Nada de `Math.random`, `Date`, `setTimeout`, DOM o Phaser en `packages/sim`. ESLint lo bloquea; no desactivar la regla.
- No instalar dependencias ni cambiar versiones sin preguntar. No frameworks de DI, ni ECS externos, ni herencia para entidades.
- No crear objetos en bucles de tick o de frame. No `any`. No `// eslint-disable` sin justificar en la misma línea.
- No tocar `dist/`, bundles generados ni lockfiles a mano. No leer PNG, aseprite ni `node_modules`.
- No añadir misiones scripteadas ni estadísticas "+X %"; si el diseño lo pide, proponer el verbo equivalente y discutirlo.
- No arreglar un test rojo cambiando el test, salvo que el test estuviera mal y se explique cuál era el error.
