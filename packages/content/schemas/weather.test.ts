import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { weatherSchema } from './weather.ts';

const example: unknown = JSON.parse(readFileSync(new URL('../data/weather/winter.json', import.meta.url), 'utf8'));

describe('weather', () => {
  it('valida el ejemplo cuando el JSON es el de data/weather/winter.json', () => {
    expect(weatherSchema.safeParse(example).success).toBe(true);
  });

  it('falla en rainStart cuando no es una probabilidad', () => {
    const result = weatherSchema.safeParse({ ...(example as object), rainStart: 1.5 });
    expect(result.error?.issues[0]?.path).toEqual(['rainStart']);
  });

  it('falla cuando windWeights no tiene ocho rumbos o son todos cero', () => {
    expect(weatherSchema.safeParse({ ...(example as object), windWeights: [1, 1] }).success).toBe(false);
    expect(weatherSchema.safeParse({ ...(example as object), windWeights: [0, 0, 0, 0, 0, 0, 0, 0] }).success).toBe(
      false,
    );
  });
});
