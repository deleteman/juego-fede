import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { siteSchema } from './site.ts';

const example: unknown = JSON.parse(readFileSync(new URL('../data/sites/house.json', import.meta.url), 'utf8'));

describe('site', () => {
  it('valida el ejemplo cuando el JSON es el de data/sites/house.json', () => {
    expect(siteSchema.safeParse(example).success).toBe(true);
  });

  it('falla en door cuando está mal tipado', () => {
    const result = siteSchema.safeParse({ ...(example as object), door: [2] });
    expect(result.error?.issues[0]?.path[0]).toBe('door');
  });

  it('falla en wallsAfter cuando no nombra una etapa del solar', () => {
    const result = siteSchema.safeParse({ ...(example as object), wallsAfter: 'cellar' });
    expect(result.error?.issues[0]?.path[0]).toBe('wallsAfter');
  });

  it('falla en solids cuando no hay una lista por etapa más la ruina', () => {
    const result = siteSchema.safeParse({ ...(example as object), solids: [[[1, 1]]] });
    expect(result.error?.issues[0]?.path[0]).toBe('solids');
  });

  it('falla en solids cuando una casilla está mal tipada', () => {
    const result = siteSchema.safeParse({ ...(example as object), solids: [[[1]], [], [], []] });
    expect(result.error?.issues[0]?.path[0]).toBe('solids');
  });
});
