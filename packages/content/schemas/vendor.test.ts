import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { vendorSchema } from './vendor.ts';

const example: unknown = JSON.parse(readFileSync(new URL('../data/vendors/peddler.json', import.meta.url), 'utf8'));

describe('vendor', () => {
  it('valida el ejemplo cuando el JSON es el de data/vendors/peddler.json', () => {
    expect(vendorSchema.safeParse(example).success).toBe(true);
  });

  it('falla en priceFactor cuando no es positivo', () => {
    const result = vendorSchema.safeParse({ ...(example as object), priceFactor: 0 });
    expect(result.error?.issues[0]?.path).toEqual(['priceFactor']);
  });

  it('falla en sells cuando un precio no es entero', () => {
    const result = vendorSchema.safeParse({ ...(example as object), sells: { lime: 1.5 } });
    expect(result.error?.issues[0]?.path).toEqual(['sells', 'lime']);
  });
});
