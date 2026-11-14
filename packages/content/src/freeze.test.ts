import { describe, expect, it } from 'vitest';
import { deepFreeze } from './freeze.ts';

describe('freeze', () => {
  it('congela todos los niveles cuando el objeto está anidado', () => {
    const value = deepFreeze({ a: { b: [{ c: 1 }] } });
    expect(Object.isFrozen(value.a.b[0])).toBe(true);
    expect(() => {
      (value.a.b[0] as { c: number }).c = 2;
    }).toThrow();
  });
});
