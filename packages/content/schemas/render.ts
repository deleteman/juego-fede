import { z } from 'zod';

/** Índice (0-based) en la hoja Kenney 1-Bit, o `custom:<id>` para un sprite propio de game/src/render/pixel-art.ts. */
const frame = z
  .union([z.int().nonnegative(), z.string().regex(/^custom:[a-z0-9-]+$/)])
  .describe('Índice de la hoja Kenney o custom:<id>');

export const renderSchema = z
  .strictObject({
    tilled: frame.describe('Tile labrado sin cultivo'),
    growing: z.tuple([frame, frame, frame]).describe('Cultivo creciendo por tercios; listo usa el icono del objeto'),
    pile: frame.describe('Pila en el suelo'),
    coin: frame.describe('Icono de monedas del HUD'),
    items: z.record(z.string(), frame).describe('Icono por objeto (data/items)'),
    places: z.record(z.string(), frame).describe('Sprite por almacén fijo, estación o vendedor (por id)'),
  })
  .describe('Sprites del juego (data/config/render.json); cambiar aquí no toca código');

export type RenderConfig = z.infer<typeof renderSchema>;
