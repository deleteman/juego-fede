import { z } from 'zod';
import { SEASONS } from './common.ts';

const chance = z.number().min(0).max(1);

/** Rumbos del viento en orden horario desde el norte; el índice es el que guarda la sim. */
export const WIND_DIRS = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'] as const;

export const weatherSchema = z
  .strictObject({
    id: z.enum(SEASONS).describe('Estación a la que se aplica; coincide con el nombre del archivo'),
    rainStart: chance.describe('Probabilidad por hora de que empiece a llover si está seco'),
    rainStop: chance.describe('Probabilidad por hora de que pare si llueve; la lluvia media dura 1/rainStop horas'),
    windShift: chance.describe('Probabilidad por hora de que el viento role a un rumbo nuevo según windWeights'),
    windWeights: z
      .tuple([z.number(), z.number(), z.number(), z.number(), z.number(), z.number(), z.number(), z.number()])
      .refine((w) => w.every((x) => x >= 0) && w.some((x) => x > 0), 'pesos ≥ 0 y al menos uno > 0')
      .describe(`Peso de cada rumbo (${WIND_DIRS.join(', ')}) al rolar el viento`),
  })
  .describe('Clima de una estación (data/weather/<estación>.json)');

export type WeatherSeason = z.infer<typeof weatherSchema>;
