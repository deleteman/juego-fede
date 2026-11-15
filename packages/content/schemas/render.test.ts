import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderSchema } from './render.ts';

const example: unknown = JSON.parse(readFileSync(new URL('../data/config/render.json', import.meta.url), 'utf8'));

describe('render', () => {
  it('valida el ejemplo cuando el JSON es el de data/config/render.json', () => {
    expect(renderSchema.safeParse(example).success).toBe(true);
  });

  it('falla cuando un sprite no es índice ni custom:<id>', () => {
    const result = renderSchema.safeParse({ ...(example as object), pile: 'saco' });
    expect(result.error?.issues[0]?.path[0]).toBe('pile');
  });
});
