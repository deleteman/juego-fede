import { z } from 'zod';
import { entityId, textKey } from './common.ts';

export const stationSchema = z
  .strictObject({
    id: entityId,
    nameKey: textKey.describe('Clave del nombre visible, con artículo («la prensa»)'),
    position: z.tuple([z.int().nonnegative(), z.int().nonnegative()]).describe('Tile (x, y) donde está'),
    noise: z
      .strictObject({
        loudness: z
          .number()
          .positive()
          .describe('Intensidad de cada golpe en el campo de sonido (como el `noise` de un arma)'),
        everyTicks: z.int().positive().describe('Ticks entre golpe y golpe mientras trabaja'),
      })
      .optional()
      .describe('Ruido mientras trabaja (serrar, martillar): de noche atrae. Sin este campo trabaja en silencio'),
  })
  .describe('Estación de trabajo fija en el mapa; hace una receta a la vez (data/stations/<id>.json)');

export type Station = z.infer<typeof stationSchema>;
