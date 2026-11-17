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
    aimTiles: z
      .number()
      .positive()
      .describe('Radio alrededor de donde cae un proyectil en el que acierta al zombie más cercano, en tiles'),
    maxProjectiles: z
      .int()
      .positive()
      .describe('Proyectiles en vuelo a la vez como mucho; con la tabla llena no se puede disparar ni lanzar'),
    dodge: z
      .strictObject({
        tiles: z.number().positive().describe('Distancia que recorre el impulso, en tiles'),
        ticks: z.int().positive().describe('Ticks que dura el impulso'),
        invulnTicks: z.int().min(0).describe('Ticks en los que nada puede agarrar al jugador desde que esquiva'),
        staminaCost: z.number().min(0).describe('Resistencia que gasta cada esquive'),
        cooldownTicks: z.int().min(0).describe('Ticks tras acabar un esquive hasta poder esquivar otra vez'),
      })
      .describe('Esquive: un impulso corto en una dirección con invulnerabilidad breve'),
    grab: z
      .strictObject({
        contactTiles: z
          .number()
          .positive()
          .describe('Distancia al jugador a la que un zombie que persigue lo agarra; persigue hasta ella'),
        taps: z.int().positive().describe('Toques rápidos (comando struggle) para soltarse'),
        biteTicks: z.int().positive().describe('Ticks desde el agarrón hasta que muerde si el jugador no se suelta'),
        releaseInvulnTicks: z
          .int()
          .min(0)
          .describe('Ticks tras soltarse o tras el mordisco en los que nada puede volver a agarrar al jugador'),
        pushTiles: z.number().min(0).describe('Cuánto aparta el jugador al zombie al soltarse, en tiles'),
        calmTicks: z
          .int()
          .min(0)
          .describe('Ticks que un zombie ignora al jugador tras soltarlo o morderlo (pierde el interés)'),
        exposure: z.number().min(0).max(1).describe('Exposición que sube cada agarrón'),
        biteExposure: z.number().min(0).max(1).describe('Exposición que sube un mordisco'),
      })
      .describe('Agarrón: el zombie en contacto inmoviliza al jugador hasta que se suelta o le muerde'),
  })
  .describe('Parámetros del combate (data/config/combat.json)');

export type CombatConfig = z.infer<typeof combatSchema>;
