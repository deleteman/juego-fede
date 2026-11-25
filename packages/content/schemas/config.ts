import { z } from 'zod';

const hour = z.number().min(0).lt(24);

export const configSchema = z
  .strictObject({
    playerSpeed: z.number().positive().max(2).describe('Tiles que avanza el jugador por tick (10 Hz) a fondo'),
    footHalfWidth: z
      .number()
      .min(0)
      .max(0.5)
      .describe('Medio ancho de los pies del jugador, en tiles: choca si un lado entra en la huella de algo sólido'),
    ticksPerDay: z.int().min(24).describe('Ticks que dura un día de juego: la escala de tiempo'),
    daysPerSeason: z.int().positive().describe('Días de cada estación; el año son cuatro estaciones'),
    dawnHour: hour.describe('Hora del amanecer (0–24): guardado, resumen del día y Crónica'),
    duskHour: hour.describe('Hora del atardecer (0–24): la decisión de refugiarse o salir'),
    whistleLoudness: z.number().positive().describe('Intensidad del silbido del jugador en el campo de sonido'),
  })
  .refine((c) => c.dawnHour < c.duskHour, { message: 'dawnHour debe ser anterior a duskHour', path: ['duskHour'] })
  .describe('Parámetros globales del mundo (data/config/world.json)');

export type Config = z.infer<typeof configSchema>;
