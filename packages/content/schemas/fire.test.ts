import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fireSchema } from './fire.ts';

const example: unknown = JSON.parse(readFileSync(new URL('../data/config/fire.json', import.meta.url), 'utf8'));

describe('fire', () => {
  it('valida el ejemplo cuando el JSON es el de data/config/fire.json', () => {
    expect(fireSchema.safeParse(example).success).toBe(true);
  });

  it('falla en spreadChance cuando pasa de 1', () => {
    expect(fireSchema.safeParse({ ...(example as object), spreadChance: 1.5 }).error?.issues[0]?.path).toEqual([
      'spreadChance',
    ]);
  });

  it('falla en burnSteps cuando no es entero', () => {
    expect(fireSchema.safeParse({ ...(example as object), burnSteps: 2.5 }).error?.issues[0]?.path).toEqual([
      'burnSteps',
    ]);
  });

  it('falla en zombie.carryChance cuando pasa de 1', () => {
    const bad = {
      ...(example as { zombie: object }),
      zombie: { ...(example as { zombie: object }).zombie, carryChance: 2 },
    };
    expect(fireSchema.safeParse(bad).error?.issues[0]?.path).toEqual(['zombie', 'carryChance']);
  });
});
