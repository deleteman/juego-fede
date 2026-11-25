import { z } from 'zod';
import { entityId, textKey } from './common.ts';

const tileXY = z.tuple([z.int().nonnegative(), z.int().nonnegative()]);
const sub = z.int().min(0).max(16);
/** Casilla sólida con su caja de choque dentro: [x, y, x0, y0, x1, y1], la caja en 1/16 de tile. */
const solidCell = z
  .tuple([z.int().nonnegative(), z.int().nonnegative(), sub, sub, sub, sub])
  .refine(([, , x0, y0, x1, y1]) => x0 < x1 && y0 < y1, 'la caja no puede estar vacía');

export const siteStageSchema = z
  .strictObject({
    id: entityId.describe('Nombre de la etapa (foundation, walls, roof); clave de texto site.stage.<id>'),
    wood: z.int().min(0).max(50).describe('Unidades de `item` que hay que aportar antes de martillar la etapa'),
    hits: z.int().min(1).max(50).describe('Martillazos que pide la etapa una vez aportada la leña'),
  })
  .describe('Una etapa de la obra: primero se aporta la leña, golpe a golpe; luego se martilla');

export const siteSchema = z
  .strictObject({
    id: entityId,
    nameKey: textKey.describe('Clave del nombre visible, con artículo («la casa»)'),
    origin: tileXY.describe('Tile (x, y) de la esquina superior izquierda de la huella'),
    size: z
      .tuple([z.int().min(1).max(16), z.int().min(1).max(16)])
      .describe('Ancho y alto de la huella en tiles; dentro no se labra'),
    walls: z
      .array(tileXY)
      .min(1)
      .describe('Tiles (x, y) que se vuelven muro al alzar los muros: cortan vista y sonido'),
    solids: z
      .array(z.array(solidCell))
      .describe(
        'Lo que choca en cada etapa ([0] ruina, [k] tras terminar k etapas): [x, y, x0, y0, x1, y1] por casilla, con ' +
          'la huella de la base del objeto (muñón, roca, mueble) en 1/16 de tile. Generadas desde los píxeles de ' +
          'render.json con `pnpm sites:solids`; nunca a mano',
      ),
    door: tileXY.describe('Tile (x, y) de la puerta: dentro de la huella y no es muro; por ahí se entra'),
    interior: z
      .tuple([z.int().nonnegative(), z.int().nonnegative(), z.int().min(1).max(16), z.int().min(1).max(16)])
      .describe('Rectángulo (x, y, ancho, alto) de suelo dentro de los muros: ahí el jugador está «dentro»'),
    bed: tileXY.describe('Tile (x, y) de la cama, dentro del interior: a su alcance se duerme'),
    chimney: tileXY.describe('Tile (x, y) de la chimenea, dentro de la huella: de ahí sale el humo del hogar'),
    item: entityId.describe('Objeto (data/items) que se aporta en cada etapa: la leña'),
    stages: z
      .array(siteStageSchema)
      .min(1)
      .max(8)
      .describe('Etapas de la obra en orden; terminadas todas, está en pie'),
    wallsAfter: entityId.describe('Id de la etapa tras la cual los muros ya cortan vista y sonido'),
    shelter: z.boolean().describe('true = se puede dormir junto a la cama; sin terminar, es refugio pobre'),
    hitNoise: z.number().min(0).max(4).describe('Sonido de cada golpe (aportar o martillar) en el campo de sonido'),
  })
  .refine((s) => s.stages.some((st) => st.id === s.wallsAfter), {
    path: ['wallsAfter'],
    message: 'no es una etapa del solar',
  })
  .refine((s) => s.solids.length === s.stages.length + 1, {
    path: ['solids'],
    message: 'una lista por etapa más la ruina',
  })
  .describe('Solar fijo de una estructura que se levanta en partida (data/sites/<id>.json); ver ADR 0004');

export type Site = z.infer<typeof siteSchema>;
export type SiteStage = z.infer<typeof siteStageSchema>;
