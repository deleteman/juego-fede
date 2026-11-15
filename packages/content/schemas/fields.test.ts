import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fieldsSchema } from './fields.ts';

const example: unknown = JSON.parse(readFileSync(new URL('../data/config/fields.json', import.meta.url), 'utf8'));

describe('fields', () => {
  it('valida el ejemplo cuando el JSON es el de data/config/fields.json', () => {
    expect(fieldsSchema.safeParse(example).success).toBe(true);
  });

  it('falla en cellTiles cuando no es entero', () => {
    expect(fieldsSchema.safeParse({ ...(example as object), cellTiles: 2.5 }).error?.issues[0]?.path).toEqual([
      'cellTiles',
    ]);
  });
});
