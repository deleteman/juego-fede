# Primer prompt para Claude Code

Pegar tal cual en la primera sesión, en la raíz del repo, después de `./init.sh`.

```
Lee CLAUDE.md y docs/adr/0001-stack.md. No leas docs/gdd.md ni docs/tecnica.md
enteros: busca con Grep la sección que necesites ("Estructura del repo",
"Patrones", "Testing") cuando la necesites.

Objetivo de esta sesión: la tarea 0.1 de docs/plan.md (monorepo y calidad).
Propón primero un plan en 10 líneas con los paquetes, las dependencias exactas
que vas a instalar (con versión) y los comandos de package.json que vas a
hacer funcionar; espera mi OK antes de instalar nada.

Restricciones: monorepo pnpm con packages/sim, game, content, tools; sim sin
DOM ni Phaser (el eslint.config.js del repo lo impone, no lo relajes); Vitest
con reporter dot; TypeScript estricto con noUncheckedIndexedAccess; un test
trivial por paquete. Los hooks de .claude/settings.json deben funcionar al
terminar: edita un .ts y comprueba que check-file.mjs se dispara.

Termina con `pnpm check` en verde, un commit por paso con Conventional
Commits, y /retro si te corrijo algo por el camino.
```

## Las sesiones siguientes

```
/clear
Tarea 0.2 del plan (docs/plan.md). Propón el plan en 10 líneas y espera mi OK.
<pegar aquí el texto completo de la tarea, con su "hecho cuando">
```

Al cerrar cada tarea: `pnpm check`, `pnpm test:sim` si tocó la sim, commit, `/retro` si hubo correcciones, y marcar la casilla en `docs/plan.md` (o en el doc, pero en uno solo).
