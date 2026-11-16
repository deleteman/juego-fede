import { z } from 'zod';
import { entityId, textKey } from './common.ts';
import { ITEM_KINDS } from './item.ts';

export const vendorSchema = z
  .strictObject({
    id: entityId,
    nameKey: textKey.describe('Clave del nombre visible, con artículo («el buhonero»)'),
    position: z.tuple([z.int().nonnegative(), z.int().nonnegative()]).describe('Tile (x, y) donde está'),
    buys: z.array(z.enum(ITEM_KINDS)).min(1).describe('Clases de objeto que compra'),
    priceFactor: z
      .number()
      .positive()
      .describe('Paga baseValue × este factor por unidad; constante hasta que llegue la economía'),
    sells: z
      .record(entityId, z.int().positive())
      .default({})
      .describe('Objetos que vende (id de data/items) y su precio en monedas por unidad'),
  })
  .describe('Vendedor fijo (data/vendors/<id>.json); placeholder de la economía');

export type Vendor = z.infer<typeof vendorSchema>;
