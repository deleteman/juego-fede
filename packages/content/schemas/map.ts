import { z } from 'zod';

/** Lo que leemos de un mapa de Tiled (JSON, orthogonal, finito); el resto de campos se ignora. */
const tileLayer = z.object({
  name: z.string(),
  type: z.literal('tilelayer'),
  width: z.int().positive(),
  height: z.int().positive(),
  data: z.array(z.int().nonnegative()),
});

export const mapSchema = z
  .object({
    width: z.int().positive().max(1024),
    height: z.int().positive().max(1024),
    infinite: z.literal(false),
    layers: z.array(z.union([tileLayer, z.object({ type: z.string() })])),
    tilesets: z.array(z.object({ firstgid: z.int().positive(), name: z.string() })).min(1),
  })
  .describe('Mapa de Tiled (data/maps/<id>.json): capas ground y objects, gid = índice de la hoja + firstgid');

export type TiledMap = z.infer<typeof mapSchema>;
export type TiledTileLayer = z.infer<typeof tileLayer>;

export function isTileLayer(layer: TiledMap['layers'][number]): layer is TiledTileLayer {
  return layer.type === 'tilelayer';
}
