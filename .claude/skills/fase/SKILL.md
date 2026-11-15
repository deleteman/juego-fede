---
name: fase
description: Arranca una tarea del plan en una sesión limpia leyendo solo su sección de docs/plan.md, docs/HANDOFF.md y las reglas aprendidas; al cerrarla escribe el handoff y pide /clear. Usar con "/fase 1.6" al empezar una tarea, o "/fase cerrar" al terminarla.
---

# /fase — una tarea por sesión, contexto mínimo

Argumento: el número de tarea (`1.6`, `2.1`, `1.6c` para una entrega parcial) o `cerrar`.

## Arrancar (`/fase X.Y`)

1. Si el contexto ya trae trabajo de otra tarea (no es una sesión recién limpiada), para y di: "Haz `/clear` y vuelve a lanzar `/fase X.Y`". No sigas.
2. Lee solo esto, en este orden:
   - `docs/HANDOFF.md` entero (máx. 30 líneas).
   - La línea de la tarea en `docs/plan.md`: `Grep "\*\*X.Y " docs/plan.md` con `-n`, y solo esa línea. No leas el resto del plan.
   - `.claude/rules/learned.md` y el rule file de la carpeta que vayas a tocar.
   - `git log --oneline -5`.
3. Del GDD y `tecnica.md`, solo las secciones que nombre la tarea, buscadas con Grep y leídas por rangos.
4. Propón el plan en 10 líneas como máximo (qué, dónde, cómo se prueba) y espera el OK, como pide CLAUDE.md.

## Cerrar (`/fase cerrar`, o al terminar la tarea sin que lo pidan)

1. Comprueba la definición de hecho de CLAUDE.md (`pnpm check`, `test:sim` si tocó la sim, commit).
2. Si la tarea quedó entera, marca su casilla en `docs/plan.md`.
3. Reescribe `docs/HANDOFF.md` (no lo amplíes) con, como máximo, 30 líneas:
   - **Hecho:** tarea y entrega cerradas, con el hash del commit.
   - **Siguiente:** la próxima tarea o entrega, en una o dos frases accionables.
   - **Decisiones vigentes:** solo las que la siguiente sesión necesita y no están en código, ADR ni reglas.
   - **Pendientes conocidos:** limitaciones o deudas que se dejaron a propósito.
4. Haz commit del handoff junto con la marca del plan (`docs: handoff tras X.Y`).
5. Termina con la sección "Para probar" y, como última línea, literalmente: "Haz `/clear` y luego `/fase <siguiente>`."
