# Barbecho — pack de arranque

Todo lo necesario para inicializar el proyecto en local y empezar la primera sesión de Claude Code. Aquí hay documentación, configuración y herramientas; el juego lo construye Claude Code siguiendo `docs/plan.md`.

## Puesta en marcha (cinco minutos)

```bash
# 1. Descomprime el pack en la carpeta del proyecto y entra en ella
cd barbecho

# 2. Comprueba herramientas, valida el pack y crea el repo con el commit inicial
chmod +x init.sh && ./init.sh

# 3. Abre Claude Code y pega el bloque de docs/PRIMER-PROMPT.md
claude
```

En Windows, `init.sh` corre en Git Bash o WSL. Requisitos: Node 22 o superior (hay `.nvmrc` con 24), pnpm (`corepack enable`), git y Claude Code. Para el teléfono, Android Studio con SDK; Xcode y cuenta de desarrollador solo si es iPhone.

## Qué contiene, separado por función

### Documentación (`docs/`)

| Archivo | Qué es |
| --- | --- |
| `docs/gdd.md` | Diseño completo del juego: visión, loop, estaciones, estímulos, zombies, Micelio, granja, fauna, combate, trampas, facciones, colonos, mundo, economía, investigación, habilidades, misterios, finales, Crónica, móvil, alcance y decisiones. Con el mapa de sistemas en `docs/img/` |
| `docs/tecnica.md` | Especificación técnica: stack, arquitectura (con diagrama), estructura del repo, patrones, testing, rendimiento, contenido y arte, móvil, flujo con Claude Code, hitos |
| `docs/plan.md` | Plan de implementación: 7 hitos, 46 tareas con casilla y "hecho cuando", ritual de sesión, semana e hito |
| `docs/PRIMER-PROMPT.md` | El mensaje exacto para la primera sesión y la plantilla de las siguientes |
| `docs/PERF-BUDGETS.md` | Presupuestos de rendimiento y tabla de mediciones en teléfono |
| `docs/LEARNINGS.md` | Histórico de aprendizajes (el resumen vivo que Claude Code carga siempre es `.claude/rules/learned.md`) |
| `docs/adr/` | Decisiones de arquitectura; `0001-stack.md` ya escrita, `README.md` con la plantilla |

Las tres primeras son copias estáticas del documento vivo en Claude (exportadas el 14 de noviembre de 2026). Si editas el doc, vuelve a exportar; si editas los `.md`, el doc queda atrás. Elige una fuente de verdad.

### Configuración de Claude Code (`CLAUDE.md`, `.claude/`)

| Archivo | Para qué |
| --- | --- |
| `CLAUDE.md` | Guía raíz (~75 líneas): pilares, mapa del repo, comandos, arquitectura, eficiencia de contexto, definición de hecho, aprendizaje, prohibiciones |
| `.claude/settings.json` | Permisos (deny de lectura a binarios, generados y lockfile; allow a `pnpm` y `git`) y hooks |
| `.claude/rules/sim.md`, `game.md`, `content.md`, `testing.md` | Reglas por carpeta; se cargan solo al tocar esos paths (`paths:` en el frontmatter) |
| `.claude/rules/learned.md` | Reglas aprendidas de tus correcciones; siempre cargado, máximo 40 líneas |
| `.claude/skills/retro` | `/retro`: convierte tu feedback en reglas; marca reincidencias y exige un mecanismo |
| `.claude/skills/day100` | `/day100`: simulación larga con varios seeds y lectura de la Crónica |
| `.claude/skills/perf` | `/perf`: benchmarks contra presupuesto y baseline |
| `.claude/skills/newsystem` | `/newsystem <nombre>`: sistema de sim con tests, bench y entrada en el tick |

### Herramientas y esqueleto del repo

| Archivo | Para qué |
| --- | --- |
| `packages/tools/hooks/guard-paths.mjs` | PreToolUse: bloquea escrituras en generados, binarios, lockfile y proyectos nativos |
| `packages/tools/hooks/check-file.mjs` | PostToolUse: ESLint y typecheck del archivo tocado; devuelve solo los errores (20 líneas máx.) |
| `eslint.config.js` | Pureza de `packages/sim` garantizada por lint: sin `Date`, `Math.random`, DOM, Phaser ni Node |
| `package.json`, `pnpm-workspace.yaml`, `.gitignore`, `.nvmrc` | Esqueleto del monorepo con los comandos que CLAUDE.md promete; Claude Code crea lo que falta en el hito 0 |
| `init.sh` | Comprueba herramientas, valida el pack, `git init` y commit inicial |

Lo que el hito 0 deja creado para que los comandos funcionen: `packages/sim`, `packages/game`, `packages/content`, `packages/tools/src/{run-days,dump-chronicle,balance-report}.ts`, `packages/tools/src/{bench-check,alloc-check}.mjs`, `tests/sim`, `tests/smoke`, `vitest.config.ts`, `vitest.sim.config.ts`, `tsconfig.base.json` y `apps/mobile`. No hay versiones de dependencias fijadas a propósito: Claude Code las propone en la tarea 0.1 y tú las apruebas.

## Cómo se trabaja

- Una tarea de `docs/plan.md` = una sesión. `/clear` al empezar, el plan en 10 líneas antes de tocar código, `pnpm check` y commit al cerrar, `/retro` si hubo correcciones, casilla marcada.
- Si Claude Code repite un error, dile "esto ya te lo dije": `/retro` lo marcará como reincidente y tendrá que proponer un hook, un lint o un test que lo haga imposible.
- Desde la tarea 0.7, build en el teléfono cada semana y una fila en `docs/PERF-BUDGETS.md`.
- `/context` enseña qué está cargado; si CLAUDE.md o las reglas crecen, recórtalas: menos de 200 líneas el raíz.
- Lecturas amplias (auditar, revisar muchos archivos) a un subagente; el contexto principal solo recibe la conclusión.
