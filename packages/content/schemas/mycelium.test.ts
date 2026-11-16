import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { myceliumSchema } from './mycelium.ts';

const example: unknown = JSON.parse(readFileSync(new URL('../data/config/mycelium.json', import.meta.url), 'utf8'));

describe('mycelium', () => {
  it('valida el ejemplo cuando el JSON es el de data/config/mycelium.json', () => {
    expect(myceliumSchema.safeParse(example).success).toBe(true);
  });

  it('falla en saturation cuando pasa de 100', () => {
    expect(myceliumSchema.safeParse({ ...(example as object), saturation: 120 }).error?.issues[0]?.path).toEqual([
      'saturation',
    ]);
  });

  it('falla en node.max cuando no es entero', () => {
    const bad = { ...(example as { node: object }), node: { sporesPerHour: 1, max: 2.5 } };
    expect(myceliumSchema.safeParse(bad).error?.issues[0]?.path).toEqual(['node', 'max']);
  });
});
