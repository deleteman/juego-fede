import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { corpsesSchema } from './corpses.ts';

const corpses = JSON.parse(readFileSync(new URL('../data/config/corpses.json', import.meta.url), 'utf8')) as object;

describe('corpses', () => {
  it('valida el ejemplo cuando el JSON es el de data/config/corpses.json', () => {
    expect(corpsesSchema.safeParse(corpses).success).toBe(true);
  });

  it('falla en blockAt cuando no es entero', () => {
    expect(corpsesSchema.safeParse({ ...corpses, blockAt: 2.5 }).error?.issues[0]?.path).toEqual(['blockAt']);
  });
});
