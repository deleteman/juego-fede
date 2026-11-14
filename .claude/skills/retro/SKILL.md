---
name: retro
description: Cierra una tarea convirtiendo las correcciones y preferencias de Fernando, y los errores propios que costaron iteraciones, en reglas de una línea. Usar al final de cualquier tarea con feedback, o cuando Fernando diga "esto ya te lo dije".
---

# /retro — capturar aprendizaje

## Pasos

1. Repasa esta conversación desde el inicio de la tarea y lista, sin comentarios, cada:
   - corrección de Fernando (código, estilo, decisión, forma de comunicar);
   - preferencia expresada aunque no fuera una corrección;
   - error propio que costó una iteración (test roto, archivo equivocado, suposición falsa).
2. Para cada punto escribe UNA regla imperativa de una línea: qué hacer la próxima vez. Nada de narrar qué pasó.
   - Mal: "Me equivoqué al poner lógica de precios en game".
   - Bien: "Toda regla de precios va en `sim/systems/economy.ts`; `game` solo muestra el snapshot."
3. Clasifica cada regla:
   - específica de una carpeta → añadir al rule file de `.claude/rules/` correspondiente (`sim.md`, `game.md`, `content.md`, `testing.md`);
   - general o de forma de trabajo → `.claude/rules/learned.md` con fecha;
   - contexto largo que merece conservarse → entrada en `docs/LEARNINGS.md` (fecha, contexto, qué falló, regla resultante).
4. Busca duplicados con Grep antes de añadir. Si la regla ya existía y volvió a fallar:
   - márcala `(reincidente)`;
   - propón en la misma respuesta un mecanismo que la haga imposible: hook en `packages/tools/hooks/`, regla de ESLint, test o invariante;
   - no cierres el retro sin que Fernando decida sobre ese mecanismo.
5. Si `learned.md` supera 40 líneas, mueve las más antiguas o ya cubiertas por un hook o lint a `docs/LEARNINGS.md`.
6. Muestra el diff propuesto de reglas (solo las líneas nuevas o cambiadas) y pide confirmación con una pregunta de una línea antes de guardar.

## Reglas del retro

- Sin autocrítica ni disculpas: reglas, no sentimientos.
- Una regla no puede tener dos ideas; si hace falta "y", son dos reglas.
- Si no hubo feedback ni errores, dilo en una línea y no añadas nada.
