import { describe, expect, it } from 'vitest';
import { limpDip, newTaps, tapsLit } from './player-fx';

describe('player-fx', () => {
  it('el anillo enciende un punto por toque, sin pasarse', () => {
    expect(tapsLit(0, 6)).toBe(0);
    expect(tapsLit(4, 6)).toBe(4);
    expect(tapsLit(9, 6)).toBe(6);
  });
  it('solo cuentan los toques nuevos mientras sigue agarrado', () => {
    expect(newTaps(2, 3, true)).toBe(1);
    expect(newTaps(3, 0, true)).toBe(0);
    expect(newTaps(2, 3, false)).toBe(0);
  });
  it('la cojera hunde 1 px una parte de cada paso', () => {
    const dips = Array.from({ length: 42 }, (_, k) => limpDip(k / 100));
    expect(dips.filter((d) => d === 1).length).toBeGreaterThan(10);
    expect(dips.filter((d) => d === 0).length).toBeGreaterThan(20);
  });
});
