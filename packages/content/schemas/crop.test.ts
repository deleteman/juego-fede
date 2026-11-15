import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cropSchema } from './crop.ts';

const example: unknown = JSON.parse(readFileSync(new URL('../data/crops/wheat.json', import.meta.url), 'utf8'));

describe('crop', () => {
  it('valida el ejemplo cuando el JSON es el de data/crops/wheat.json', () => {
    expect(cropSchema.safeParse(example).success).toBe(true);
  });

  it('falla en growthDays cuando viene como texto', () => {
    const result = cropSchema.safeParse({ ...(example as object), growthDays: 'ocho' });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(['growthDays']);
  });

  it('falla en ripeDays cuando es cero', () => {
    const result = cropSchema.safeParse({ ...(example as object), ripeDays: 0 });
    expect(result.error?.issues[0]?.path).toEqual(['ripeDays']);
  });

  it('falla cuando el id no es kebab-case o hay campos desconocidos', () => {
    expect(cropSchema.safeParse({ ...(example as object), id: 'Wheat_1' }).success).toBe(false);
    expect(cropSchema.safeParse({ ...(example as object), yieldBonus: 0.2 }).success).toBe(false);
  });
});
