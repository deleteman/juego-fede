---
paths:
  - "packages/content/**"
---
# Reglas del contenido

- Un JSON por entidad en `data/<tipo>/<id>.json`; un esquema zod por tipo en `schemas/<tipo>.ts`; `pnpm content:build` valida y genera `generated/bundle.ts` (nunca editar a mano).
- Ids en kebab-case, estables para siempre. Renombrar está prohibido; se añade `deprecated: true` y un `replacedBy`.
- Todo número de balance vive aquí. Un cambio de balance es un commit `content:` que no toca TypeScript.
- Textos visibles en español en `data/text/*.json` por clave (`ui.inventory.title`). Las claves se referencian desde código; el texto nunca.
- Cada tipo nuevo lleva: esquema, un ejemplo válido, un test de que el ejemplo valida, y un test de que un campo mal tipado falla.
- Antes de dar por hecho: `pnpm content:check`. El bundle se importa congelado (`Object.freeze` profundo) en `sim` y `game`.
- Documentar cada campo del esquema con `.describe()`; de ahí se genera la referencia para el diseñador.
- Valores que son verbos (una capacidad nueva) se modelan como enums o flags; evitar modificadores porcentuales salvo que el GDD lo pida explícitamente.
