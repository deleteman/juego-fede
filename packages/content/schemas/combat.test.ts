import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { combatSchema } from './combat.ts';

const example: unknown = JSON.parse(readFileSync(new URL('../data/config/combat.json', import.meta.url), 'utf8'));

describe('combat', () => {
  it('valida el ejemplo cuando el JSON es el de data/config/combat.json', () => {
    expect(combatSchema.safeParse(example).success).toBe(true);
  });

  it('falla en kit cuando está vacío', () => {
    expect(combatSchema.safeParse({ ...(example as object), kit: [] }).error?.issues[0]?.path).toEqual(['kit']);
  });

  it('falla en downTicks cuando no es entero', () => {
    expect(combatSchema.safeParse({ ...(example as object), downTicks: 2.5 }).error?.issues[0]?.path).toEqual([
      'downTicks',
    ]);
  });
});
