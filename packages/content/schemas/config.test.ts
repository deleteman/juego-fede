import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { configSchema } from './config.ts';

const example: unknown = JSON.parse(readFileSync(new URL('../data/config/world.json', import.meta.url), 'utf8'));

describe('config', () => {
  it('valida el ejemplo cuando el JSON es el de data/config/world.json', () => {
    expect(configSchema.safeParse(example).success).toBe(true);
  });

  it('falla en ticksPerDay cuando no es entero', () => {
    const result = configSchema.safeParse({ ...(example as object), ticksPerDay: 90.5 });
    expect(result.error?.issues[0]?.path).toEqual(['ticksPerDay']);
  });

  it('falla en duskHour cuando el atardecer no va después del amanecer', () => {
    const result = configSchema.safeParse({ ...(example as object), dawnHour: 20, duskHour: 6 });
    expect(result.error?.issues[0]?.path).toEqual(['duskHour']);
  });
});
