import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { recipeSchema } from './recipe.ts';

const example: unknown = JSON.parse(readFileSync(new URL('../data/recipes/press-oil.json', import.meta.url), 'utf8'));

describe('recipe', () => {
  it('valida el ejemplo cuando el JSON es el de data/recipes/press-oil.json', () => {
    expect(recipeSchema.safeParse(example).success).toBe(true);
  });

  it('falla en hours cuando está mal tipado', () => {
    const result = recipeSchema.safeParse({ ...(example as object), hours: 0 });
    expect(result.error?.issues[0]?.path[0]).toBe('hours');
  });
});
