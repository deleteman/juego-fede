import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { stationSchema } from './station.ts';

const example: unknown = JSON.parse(readFileSync(new URL('../data/stations/press.json', import.meta.url), 'utf8'));

describe('station', () => {
  it('valida el ejemplo cuando el JSON es el de data/stations/press.json', () => {
    expect(stationSchema.safeParse(example).success).toBe(true);
  });

  it('falla en position cuando está mal tipado', () => {
    const result = stationSchema.safeParse({ ...(example as object), position: [1] });
    expect(result.error?.issues[0]?.path[0]).toBe('position');
  });
});
