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
    noise: z.number().min(0).describe('Volumen del golpe en el campo de sonido (0 = silencioso)'),
    reachTiles: z.number().positive().describe('Distancia máxima del jugador al objetivo, en tiles'),
    pushTiles: z.number().min(0).describe('Tiles que el golpe aparta al zombie del jugador'),
    staminaCost: z.number().min(0).describe('Resistencia que gasta cada uso'),
    cooldownTicks: z.int().min(0).describe('Ticks hasta poder volver a usar un arma tras usar esta (lenta = más)'),
  })
  .describe('Arma o herramienta usada como arma (data/weapons/<id>.json): se define por propiedades, no por daño');

export type Weapon = z.infer<typeof weaponSchema>;
