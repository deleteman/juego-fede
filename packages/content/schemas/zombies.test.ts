import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { zombiesSchema } from './zombies.ts';

const example: unknown = JSON.parse(readFileSync(new URL('../data/config/zombies.json', import.meta.url), 'utf8'));

describe('zombies', () => {
  it('valida el ejemplo cuando el JSON es el de data/config/zombies.json', () => {
    expect(zombiesSchema.safeParse(example).success).toBe(true);
  });

  it('falla en capacity cuando no es entero', () => {
    expect(zombiesSchema.safeParse({ ...(example as object), capacity: 2.5 }).error?.issues[0]?.path).toEqual([
      'capacity',
    ]);
  });

  it('falla en griton.smell cuando pasa de 1', () => {
    const ex = example as { griton: object };
    const bad = { ...ex, griton: { ...ex.griton, smell: 2 } };
    expect(zombiesSchema.safeParse(bad).error?.issues[0]?.path).toEqual(['griton', 'smell']);
  });

  it('falla en horde.minAgents cuando una horda sería un solo zombie', () => {
    const bad = { ...(example as { horde: object }), horde: { minAgents: 1 } };
    expect(zombiesSchema.safeParse(bad).error?.issues[0]?.path).toEqual(['horde', 'minAgents']);
  });
});
