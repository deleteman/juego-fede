import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { textSchema } from './text.ts';

const example: unknown = JSON.parse(readFileSync(new URL('../data/text/es/crops.json', import.meta.url), 'utf8'));

describe('text', () => {
  it('valida el ejemplo cuando el JSON es el de data/text/es/crops.json', () => {
    expect(textSchema.safeParse(example).success).toBe(true);
  });

  it('falla cuando un texto no es string o la clave no tiene puntos', () => {
    expect(textSchema.safeParse({ 'crop.wheat.name': 3 }).success).toBe(false);
    expect(textSchema.safeParse({ trigo: 'Trigo' }).success).toBe(false);
  });
});
