import { z } from 'zod';

export const configSchema = z
  .strictObject({
    playerSpeed: z.number().positive().max(2).describe('Tiles que avanza el jugador por tick (10 Hz) a fondo'),
    ticksPerDay: z.int().positive().describe('Ticks que dura un día de juego: la escala de tiempo'),
  })
  .describe('Parámetros globales del mundo (data/config/world.json)');

export type Config = z.infer<typeof configSchema>;
