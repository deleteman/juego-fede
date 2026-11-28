---
paths:
  - "packages/content/**"
---
# Reglas del contenido

- Un JSON por entidad en `data/<tipo>/<id>.json`; un esquema zod por tipo en `schemas/<tipo>.ts`; `pnpm content:build` valida y genera `generated/bundle.ts` (nunca editar a mano).
- Ids en kebab-case, estables para siempre. Renombrar está prohibido; se añade `deprecated: true` y un `replacedBy`.
- Todo número de balance vive aquí. Un cambio de balance es un commit `content:` que no toca TypeScript.
- Textos visibles por idioma en `data/text/<locale>/*.json` por clave (`ui.inventory.title`); idiomas en `data/config/i18n.json` y todos con las mismas claves que el de referencia (`es`). El código usa `t(key, params)` de `createTranslator`; el texto nunca. Plurales con claves `.one`/`.other` y `count`.
- Cada tipo nuevo lleva: esquema, un ejemplo válido, un test de que el ejemplo valida, y un test de que un campo mal tipado falla.
- Antes de dar por hecho: `pnpm content:check`. El bundle se importa congelado (`Object.freeze` profundo) en `sim` y `game`.
- Documentar cada campo del esquema con `.describe()`; de ahí se genera la referencia para el diseñador.
- Valores que son verbos (una capacidad nueva) se modelan como enums o flags; evitar modificadores porcentuales salvo que el GDD lo pida explícitamente.
- Un nombre que se inserta con artículo usa su clave `.definite` («la primavera»); la plantilla nunca fija el artículo.
- Fija el peso de un término nuevo del micelio a partir de su máximo (peso × valor máximo) frente a `saturation`; nunca a ojo. (puddle 400 → 60)
- Tras editar un JSON de `data/` con un script, pásale `pnpm exec prettier --write`. (render.json 2.7e2c)
- No pongas «de» ni «a» delante de un {nombre} con artículo en una plantilla: «el» se contrae (del, al); reformula la frase. (Crónica del banco 3.0)
- Antes de fijar la posición de una estación o lugar, comprueba que cae fuera de la huella de todo solar. (banco en la casa 3.0)
