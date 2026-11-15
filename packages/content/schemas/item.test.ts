import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { itemSchema } from './item.ts';

const example: unknown = JSON.parse(readFileSync(new URL('../data/items/tomato.json', import.meta.url), 'utf8'));

describe('item', () => {
  it('valida el ejemplo cuando el JSON es el de data/items/tomato.json', () => {
    expect(itemSchema.safeParse(example).success).toBe(true);
  });

  it('falla en kind cuando la clase no existe', () => {
    const result = itemSchema.safeParse({ ...(example as object), kind: 'fruta' });
    expect(result.error?.issues[0]?.path).toEqual(['kind']);
  });
});
