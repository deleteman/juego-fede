import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { storageSchema } from './storage.ts';

const example: unknown = JSON.parse(readFileSync(new URL('../data/config/storage.json', import.meta.url), 'utf8'));

describe('storage', () => {
  it('valida el ejemplo cuando el JSON es el de data/config/storage.json', () => {
    expect(storageSchema.safeParse(example).success).toBe(true);
  });

  it('falla en maxStacks cuando no es entero', () => {
    expect(storageSchema.safeParse({ ...(example as object), maxStacks: 1.5 }).error?.issues[0]?.path).toEqual([
      'maxStacks',
    ]);
  });
});
