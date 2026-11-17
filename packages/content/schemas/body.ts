import { z } from 'zod';

export const bodySchema = z
  .strictObject({
    exposure: z
      .strictObject({
        sporeMin: z
          .number()
          .min(0)
          .describe('Esporas en el aire de la celda del jugador por debajo de las cuales no se respiran'),
        perSporeHour: z
          .number()
          .min(0)
          .describe(
            'Exposición que sube por hora y por unidad de esporas en la celda del jugador (por encima de sporeMin)',
          ),
        restPerHour: z.number().min(0).describe('Exposición que baja por hora mientras el jugador duerme'),
        markStep: z
          .number()
          .positive()
          .max(1)
          .describe('Cada cuánto (de 0 a 1) la Crónica avisa de que la exposición sube o baja'),
      })
      .describe('Exposición: medidor de 0 a 1 que sube con esporas, agarrones y mordiscos y baja con el descanso'),
    wound: z
      .strictObject({
        limpSpeed: z
          .number()
          .positive()
          .max(1)
          .describe('Fracción de la velocidad con la que anda el jugador con la pierna herida (cojea)'),
        nightsToHeal: z.int().positive().describe('Noches dormidas que tarda en curarse una herida'),
      })
      .describe('Herida simple: un mordisco hiere la pierna y el jugador cojea hasta curarse durmiendo'),
  })
  .describe('Cuerpo del jugador: exposición y heridas (data/config/body.json)');

export type BodyConfig = z.infer<typeof bodySchema>;
