import { z } from 'zod';
import { deprecation, entityId, textKey } from './common.ts';

export const ITEM_KINDS = ['grain', 'produce', 'processed', 'fuel', 'tool', 'part'] as const;

export const itemSchema = z
  .strictObject({
    id: entityId,
    nameKey: textKey.describe('Clave del nombre visible del objeto'),
    kind: z
      .enum(ITEM_KINDS)
      .describe(
        'Clase: decide en qué almacenes cabe (el silo solo acepta grano); tool = se gasta al usarlo (cal, cerillas); part = pieza para levantar o fabricar (tablas, clavos)',
      ),
    baseValue: z.number().positive().describe('Valor de referencia por unidad; procesar siempre lo sube'),
    shelfLife: z
      .strictObject({
        dry: z.number().positive().describe('Días que dura a humedad 0'),
        humid: z.number().positive().describe('Días que dura a humedad 1'),
      })
      .optional()
      .describe('Vida útil; a humedad h dura dry^(1−h) · humid^h días. Sin este campo no caduca'),
    ...deprecation,
  })
  .describe('Objeto que se guarda en almacenes (data/items/<id>.json)');

export type Item = z.infer<typeof itemSchema>;
