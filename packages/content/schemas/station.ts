import { z } from 'zod';
import { entityId, textKey } from './common.ts';

export const stationSchema = z
  .strictObject({
    id: entityId,
    nameKey: textKey.describe('Clave del nombre visible, con artículo («la prensa»)'),
    position: z.tuple([z.int().nonnegative(), z.int().nonnegative()]).describe('Tile (x, y) donde está'),
  })
  .describe('Estación de trabajo fija en el mapa; hace una receta a la vez (data/stations/<id>.json)');

export type Station = z.infer<typeof stationSchema>;
