import { z } from 'zod';

const unit = z.number().min(0).max(1);

export const storageSchema = z
  .strictObject({
    ambientDry: unit.describe('Humedad del ambiente sin lluvia (mochila, suelo seco)'),
    ambientRain: unit.describe('Humedad del ambiente mientras llueve'),
    maxStacks: z.int().positive().max(65535).describe('Pilas que caben en el mundo entre todos los almacenes'),
  })
  .describe('Parámetros de almacenamiento (data/config/storage.json)');

export type StorageConfig = z.infer<typeof storageSchema>;
