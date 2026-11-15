import { z } from 'zod';
import { deprecation, entityId, textKey } from './common.ts';

export const ITEM_KINDS = ['grain', 'produce'] as const;

export const itemSchema = z
  .strictObject({
    id: entityId,
    nameKey: textKey.describe('Clave del nombre visible del objeto'),
    kind: z.enum(ITEM_KINDS).describe('Clase: decide en qué almacenes cabe (el silo solo acepta grano)'),
    shelfLife: z
      .strictObject({
        dry: z.number().positive().describe('Días que dura a humedad 0'),
        humid: z.number().positive().describe('Días que dura a humedad 1'),
      })
      .describe('Vida útil; a humedad h dura dry^(1−h) · humid^h días (interpolación geométrica)'),
    ...deprecation,
  })
  .describe('Objeto que se guarda en almacenes (data/items/<id>.json)');

export type Item = z.infer<typeof itemSchema>;
