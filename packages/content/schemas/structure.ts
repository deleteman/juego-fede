import { z } from 'zod';
import { entityId } from './common.ts';

export const STRUCTURE_KINDS = ['tree', 'building'] as const;

/** Celda vacía dentro del rectángulo de la estructura (p. ej. alrededor de una chimenea). */
export const NO_TILE = -1;

export const structureSchema = z
  .strictObject({
    id: entityId,
    kind: z.enum(STRUCTURE_KINDS).describe('tree: su base da sombra · building: casas, cobertizos, muros'),
    tiles: z
      .array(z.array(z.int().min(NO_TILE)).min(1))
      .min(1)
      .refine((rows) => rows.every((r) => r.length === rows[0]?.length), 'todas las filas deben medir lo mismo')
      .describe('Filas de arriba a abajo con índices del tileset del mapa (render.mapTileset); -1 = sin tile'),
    over: z
      .int()
      .min(0)
      .describe(
        'Filas de arriba que se dibujan sobre el jugador (copa, tejado): se pisan por detrás y no se labran. ' +
          'El resto es la base: va bajo el jugador y ocupa el tile',
      ),
  })
  .refine((s) => s.over < s.tiles.length, { path: ['over'], message: 'tiene que quedar al menos una fila de base' })
  .describe('Estructura de varios tiles (data/structures/<id>.json): árboles, casas; el mapa las estampa por capas');

export type Structure = z.infer<typeof structureSchema>;
