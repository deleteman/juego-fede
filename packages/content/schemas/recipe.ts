import { z } from 'zod';
import { entityId, textKey } from './common.ts';

export const RECIPE_WORK = ['saw', 'hammer'] as const;

const amount = z.strictObject({
  item: entityId.describe('Objeto de data/items'),
  qty: z.int().positive().describe('Unidades'),
});

export const recipeSchema = z
  .strictObject({
    id: entityId,
    nameKey: textKey.describe('Clave del nombre visible, en infinitivo («prensar aceite»)'),
    station: entityId.describe('Estación de data/stations donde se hace'),
    inputs: z.array(amount).min(1).describe('Lo que consume de la mochila al empezar'),
    output: amount.describe('Lo que sale al terminar'),
    hours: z.int().positive().describe('Horas de juego que tarda'),
    work: z
      .enum(RECIPE_WORK)
      .optional()
      .describe('Cómo se trabaja, para su efecto en el sitio: saw = serrín, hammer = chispas. Sin este campo, nada'),
  })
  .describe('Receta de procesado (data/recipes/<id>.json); la salida vale más que las entradas');

export type Recipe = z.infer<typeof recipeSchema>;
