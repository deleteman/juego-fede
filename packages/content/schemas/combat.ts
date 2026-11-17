import { z } from 'zod';
import { entityId } from './common.ts';

export const combatSchema = z
  .strictObject({
    kit: z
      .array(entityId)
      .min(1)
      .describe('Armas que el jugador lleva siempre (ids de data/weapons): las herramientas son las armas'),
    stamina: z
      .strictObject({
        max: z.number().positive().describe('Resistencia llena'),
        perTick: z.number().min(0).describe('Resistencia que se recupera por tick'),
      })
      .describe('Resistencia: cada golpe la gasta; sin ella no se golpea (nadie siega una horda a mano)'),
    stunTicks: z.int().positive().describe('Ticks que un zombie queda aturdido tras un golpe contundente'),
    downTicks: z.int().positive().describe('Ticks que un zombie tarda en levantarse tras ser derribado'),
  })
  .describe('Parámetros del combate (data/config/combat.json)');

export type CombatConfig = z.infer<typeof combatSchema>;
