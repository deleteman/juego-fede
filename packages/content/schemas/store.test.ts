import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { storeSchema } from './store.ts';

const read = (id: string): unknown =>
  JSON.parse(readFileSync(new URL(`../data/stores/${id}.json`, import.meta.url), 'utf8'));

describe('store', () => {
  it('valida los cuatro almacenes de ejemplo', () => {
    for (const id of ['backpack', 'silo', 'cellar', 'ground'])
      expect(storeSchema.safeParse(read(id)).success).toBe(true);
  });

  it('falla cuando un almacén fijo no tiene posición', () => {
    const silo = { ...(read('silo') as Record<string, unknown>) };
    delete silo['position'];
    expect(storeSchema.safeParse(silo).success).toBe(false);
  });
});
