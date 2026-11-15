import { z } from 'zod';
import { deprecation, entityId, LEVELS, SEASONS, textKey } from './common.ts';

export const cropSchema = z
  .strictObject({
    id: entityId,
    nameKey: textKey.describe('Clave del nombre visible del cultivo'),
    seasons: z.array(z.enum(SEASONS)).min(1).describe('Estaciones en las que se puede sembrar'),
    growthDays: z.int().positive().describe('Días de juego desde la siembra hasta la cosecha'),
    water: z.enum(LEVELS).describe('Necesidad de agua'),
    sun: z.enum(LEVELS).describe('Necesidad de sol'),
    yield: z.int().positive().describe('Unidades que da una cosecha'),
    item: entityId.describe('Objeto que da la cosecha (data/items)'),
    fuel: z.boolean().describe('La cosecha se puede convertir en combustible (aceite o alcohol)'),
    ...deprecation,
  })
  .describe('Cultivo base');

export type Crop = z.infer<typeof cropSchema>;
