// Cadáveres (3.2b): lo que deja cada muerte por arma o trampa en su casilla. El fuego no deja.
import { z } from 'zod';

export const corpsesSchema = z
  .strictObject({
    blockAt: z
      .int()
      .min(1)
      .max(255)
      .describe('Cadáveres en una casilla a partir de los que la pila choca con todos (no corta vista ni sonido)'),
    organic: z
      .number()
      .min(0)
      .describe('Materia orgánica que suma cada cadáver al objetivo del micelio (restos marchitos = 1)'),
    organicMax: z.number().min(0).describe('Tope de materia orgánica de una pila, por muy alta que sea'),
  })
  .describe('Cadáveres: se apilan, bloquean y crían micelio si no se limpian (data/config/corpses.json)');

export type CorpsesConfig = z.infer<typeof corpsesSchema>;
