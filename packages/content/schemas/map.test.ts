import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { mapSchema } from './map.ts';

const example: unknown = JSON.parse(readFileSync(new URL('../data/maps/farm.json', import.meta.url), 'utf8'));

describe('map', () => {
  it('valida el ejemplo cuando el JSON es el de data/maps/farm.json', () => {
    expect(mapSchema.safeParse(example).success).toBe(true);
  });

  it('falla cuando el mapa es infinito', () => {
    expect(mapSchema.safeParse({ ...(example as object), infinite: true }).success).toBe(false);
  });
});
