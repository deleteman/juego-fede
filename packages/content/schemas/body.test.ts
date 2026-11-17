import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bodySchema } from './body.ts';

const example = JSON.parse(readFileSync(new URL('../data/config/body.json', import.meta.url), 'utf8')) as {
  wound: object;
};

describe('body', () => {
  it('valida el ejemplo cuando el JSON es el de data/config/body.json', () => {
    expect(bodySchema.safeParse(example).success).toBe(true);
  });

  it('falla en wound.nightsToHeal cuando no es entero', () => {
    const bad = { ...example, wound: { ...example.wound, nightsToHeal: 1.5 } };
    expect(bodySchema.safeParse(bad).error?.issues[0]?.path).toEqual(['wound', 'nightsToHeal']);
  });
});
