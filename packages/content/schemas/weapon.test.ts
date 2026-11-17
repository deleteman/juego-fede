import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { weaponSchema } from './weapon.ts';

const example: unknown = JSON.parse(readFileSync(new URL('../data/weapons/shovel.json', import.meta.url), 'utf8'));

describe('weapon', () => {
  it('valida el ejemplo cuando el JSON es el de data/weapons/shovel.json', () => {
    expect(weaponSchema.safeParse(example).success).toBe(true);
  });

  it('falla en damage cuando no es un tipo de daño', () => {
    const result = weaponSchema.safeParse({ ...(example as object), damage: 'fire' });
    expect(result.error?.issues[0]?.path).toEqual(['damage']);
  });

  it('falla en cooldownTicks cuando no es entero', () => {
    const result = weaponSchema.safeParse({ ...(example as object), cooldownTicks: 1.5 });
    expect(result.error?.issues[0]?.path).toEqual(['cooldownTicks']);
  });

  it('falla en flightTicks cuando un arma a distancia no vuela', () => {
    const slingshot: unknown = JSON.parse(
      readFileSync(new URL('../data/weapons/slingshot.json', import.meta.url), 'utf8'),
    );
    const result = weaponSchema.safeParse({ ...(slingshot as object), flightTicks: 0 });
    expect(result.error?.issues[0]?.path).toEqual(['flightTicks']);
  });
});
