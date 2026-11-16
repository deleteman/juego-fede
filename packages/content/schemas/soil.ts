import { z } from 'zod';
import { entityId, textKey } from './common.ts';

export const soilSchema = z
  .strictObject({
    id: entityId,
    nameKey: textKey.describe('Clave del nombre visible del suelo'),
    tiles: z
      .array(z.int().nonnegative())
      .describe('Índices (0-based) de la hoja Kenney 1-Bit en la capa ground que son este suelo'),
    baseMoisture: z.number().min(0).max(1).describe('Humedad hacia la que vuelve el suelo sin lluvia ni riego'),
    drainage: z
      .number()
      .min(0)
      .max(1)
      .describe('Fracción por hora de la distancia a baseMoisture que se recupera (más alto = drena antes)'),
    tillable: z.boolean().describe('Se puede labrar con till'),
    flammability: z
      .number()
      .min(0)
      .max(1)
      .describe('Combustible del suelo sin labrar (la hierba de la pradera arde; la grava no)'),
  })
  .describe('Tipo de suelo (data/soil/<id>.json)');

export type Soil = z.infer<typeof soilSchema>;
