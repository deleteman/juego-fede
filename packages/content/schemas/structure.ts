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
    fell: z
      .strictObject({
        hits: z.int().min(1).max(10).describe('Golpes de hacha que aguanta antes de caer'),
        item: entityId.describe('Objeto (data/items) que deja en el suelo al caer: la leña'),
        qty: z.int().min(0).max(20).describe('Unidades de `item` que deja al caer'),
      })
      .optional()
      .describe('Solo árboles (y obligatorio en ellos): cómo se tala con el hacha'),
    trunk: z
      .boolean()
      .default(false)
      .describe(
        'true = su base choca con el jugador y los zombies hasta que se tala (tronco); false = se atraviesa (arbusto)',
      ),
    trunkBox: z
      .tuple([z.int().min(0).max(16), z.int().min(0).max(16), z.int().min(0).max(16), z.int().min(0).max(16)])
      .optional()
      .describe(
        'Huella del tronco en su casilla de base [x0, y0, x1, y1], en 1/16 de tile; la genera `pnpm sites:solids`',
      ),
  })
  .refine((s) => s.over < s.tiles.length, { path: ['over'], message: 'tiene que quedar al menos una fila de base' })
  .refine((s) => (s.kind === 'tree') === (s.fell !== undefined), {
    path: ['fell'],
    message: 'los árboles llevan fell y el resto no',
  })
  .refine((s) => !s.trunk || s.trunkBox !== undefined, { path: ['trunkBox'], message: 'un tronco lleva su huella' })
  .describe('Estructura de varios tiles (data/structures/<id>.json): árboles, casas; el mapa las estampa por capas');

export type Structure = z.infer<typeof structureSchema>;
