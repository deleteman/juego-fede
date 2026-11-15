import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { soilSchema } from './soil.ts';

const example: unknown = JSON.parse(readFileSync(new URL('../data/soil/meadow.json', import.meta.url), 'utf8'));

describe('soil', () => {
  it('valida el ejemplo cuando el JSON es el de data/soil/meadow.json', () => {
    expect(soilSchema.safeParse(example).success).toBe(true);
  });

  it('falla en drainage cuando no está en [0, 1]', () => {
    const result = soilSchema.safeParse({ ...(example as object), drainage: 2 });
    expect(result.error?.issues[0]?.path).toEqual(['drainage']);
  });
});
