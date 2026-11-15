import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { farmSchema } from './farm.ts';

const example: unknown = JSON.parse(readFileSync(new URL('../data/config/farm.json', import.meta.url), 'utf8'));

describe('farm', () => {
  it('valida el ejemplo cuando el JSON es el de data/config/farm.json', () => {
    expect(farmSchema.safeParse(example).success).toBe(true);
  });

  it('falla cuando una banda de humedad tiene el mínimo por encima del máximo', () => {
    const bad = { ...(example as object), waterBands: { low: [0.7, 0.1], medium: [0.2, 0.8], high: [0.4, 1] } };
    expect(farmSchema.safeParse(bad).error?.issues[0]?.path).toEqual(['waterBands', 'low']);
  });

  it('falla en droughtHours cuando no es entero', () => {
    const result = farmSchema.safeParse({ ...(example as object), droughtHours: 1.5 });
    expect(result.error?.issues[0]?.path).toEqual(['droughtHours']);
  });
});
