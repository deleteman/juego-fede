import { z } from 'zod';
import { entityId, textKey } from './common.ts';

/** Cómo llega el golpe: cuerpo a cuerpo, a distancia con proyectil o lanzando el arma misma. */
export const WEAPON_DELIVERIES = ['melee', 'ranged', 'thrown'] as const;
/** Tipo de daño: contundente aturde y empuja, cortante derriba, leve solo distrae, ninguno no toca. */
export const DAMAGE_KINDS = ['blunt', 'cut', 'light', 'none'] as const;

export const weaponSchema = z
  .strictObject({
    id: entityId,
    nameKey: textKey.describe(
      'Clave del nombre visible, sin artículo («pala»); con artículo en `weapon.<id>.definite`',
    ),
    delivery: z
      .enum(WEAPON_DELIVERIES)
      .describe('melee = golpe cuerpo a cuerpo; ranged = proyectil; thrown = se lanza'),
    damage: z
      .enum(DAMAGE_KINDS)
      .describe('blunt aturde y empuja (a un aturdido lo derriba); cut derriba; light distrae; none no toca'),
    noise: z
      .number()
      .min(0)
      .describe('Volumen en el campo de sonido donde golpea o cae (0 = silencioso); quien dispara o lanza no suena'),
    reachTiles: z.number().positive().describe('Distancia máxima del jugador al objetivo, en tiles'),
    pushTiles: z.number().min(0).describe('Tiles que el golpe aparta al zombie del jugador'),
    staminaCost: z.number().min(0).describe('Resistencia que gasta cada uso'),
    flightTicks: z
      .int()
      .min(0)
      .describe(
        'Ticks de vuelo hasta caer a alcance máximo (más cerca, proporcionalmente menos; mínimo 1); 0 en cuerpo a cuerpo',
      ),
    cooldownTicks: z.int().min(0).describe('Ticks hasta poder volver a usar un arma tras usar esta (lenta = más)'),
  })
  .refine((w) => (w.delivery === 'melee') === (w.flightTicks === 0), {
    path: ['flightTicks'],
    message: 'flightTicks es 0 solo en las armas cuerpo a cuerpo',
  })
  .describe('Arma o herramienta usada como arma (data/weapons/<id>.json): se define por propiedades, no por daño');

export type Weapon = z.infer<typeof weaponSchema>;
