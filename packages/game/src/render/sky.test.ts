import { describe, expect, it } from 'vitest';
import { skyTint, type Tint } from './sky';

const at = (hour: number): Tint => skyTint(hour, 6, 20, { color: 0, alpha: 0 });

describe('sky', () => {
  it('no tiñe a mediodía', () => {
    expect(at(13).alpha).toBe(0);
  });

  it('oscurece a medianoche más que en el resplandor del atardecer', () => {
    expect(at(0).alpha).toBeGreaterThan(at(20).alpha);
    expect(at(20).alpha).toBeGreaterThan(at(13).alpha);
  });

  it('cambia sin saltos alrededor del amanecer', () => {
    for (let h = 4; h < 8; h += 0.25) expect(Math.abs(at(h + 0.25).alpha - at(h).alpha)).toBeLessThan(0.1);
  });
});
