import { z } from 'zod';
import { entityId, textKey } from './common.ts';
import { ITEM_KINDS } from './item.ts';

const base = {
  id: entityId,
  nameKey: textKey.describe('Clave del nombre visible del almacén'),
  accepts: z.array(z.enum(ITEM_KINDS)).min(1).describe('Clases de objeto que admite'),
};

export const storeSchema = z
  .discriminatedUnion('role', [
    z.strictObject({
      ...base,
      role: z.literal('carried').describe('Lo lleva el jugador: siempre al alcance, humedad del ambiente'),
      slots: z.int().positive().max(32).describe('Ranuras: cada objeto ocupa una por cada `stackSize` unidades'),
      stackSize: z.int().positive().describe('Unidades de un mismo objeto por ranura; lo que pasa abre otra'),
    }),
    z.strictObject({
      ...base,
      role: z.literal('placed').describe('Fijo en el mapa: hay que estar a su alcance'),
      capacity: z.int().positive().describe('Unidades que caben'),
      humidity: z.number().min(0).max(1).describe('Humedad propia del almacén'),
      position: z.tuple([z.int().nonnegative(), z.int().nonnegative()]).describe('Tile (x, y) donde está'),
    }),
    z.strictObject({
      ...base,
      role: z.literal('ground').describe('Pilas sueltas en un tile: sin límite, humedad del suelo o de la lluvia'),
    }),
  ])
  .describe('Almacén (data/stores/<id>.json)');

export type Store = z.infer<typeof storeSchema>;
