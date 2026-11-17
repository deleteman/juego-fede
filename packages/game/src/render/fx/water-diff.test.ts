import { createFrame } from '@barbecho/sim';
import { describe, expect, it } from 'vitest';
import { createTrail, createWaterDiff, diffWater, TRAIL, trailStep } from './water-diff';

describe('water-diff', () => {
  it('no dispara ondas en el primer frame aunque el jugador ya esté en un charco', () => {
    const f = createFrame(4, 1);
    f.puddle[1] = 40;
    f.playerX = 1.5;
    const d = createWaterDiff(4, 8);
    diffWater(d, f);
    expect(d.rippleCount).toBe(0);
    expect(d.playerWet).toBe(true);
  });

  it('dispara una onda al entrar en un charco y en cada paso dentro, no al salir', () => {
    const f = createFrame(4, 1);
    f.puddle[1] = 40;
    f.puddle[2] = 40;
    const d = createWaterDiff(4, 8);
    const at = (x: number): number => {
      f.playerX = x;
      diffWater(d, f);
      return d.rippleCount;
    };
    expect(at(0.5)).toBe(0);
    expect(at(1.2)).toBe(1);
    expect(d.ripples[0]).toBeCloseTo(1.2);
    expect(at(1.6)).toBe(0);
    expect(at(2.1)).toBe(1);
    expect(at(3.1)).toBe(0);
    expect(d.playerWet).toBe(false);
  });

  it('dispara ondas por los agentes y no hereda el tile de uno que ya no está', () => {
    const f = createFrame(4, 1);
    f.puddle[2] = 40;
    const d = createWaterDiff(4, 8);
    f.agents.count = 1;
    f.agents.x[0] = 1.5;
    diffWater(d, f);
    f.agents.x[0] = 2.5;
    diffWater(d, f);
    expect(d.rippleCount).toBe(1);
    f.agents.count = 0;
    diffWater(d, f);
    f.agents.count = 1;
    f.agents.x[0] = 2.5;
    diffWater(d, f);
    expect(d.rippleCount).toBe(0);
  });
});

describe('trail', () => {
  it('deja huellas alternas cada zancada al salir del charco y se agotan', () => {
    const t = createTrail();
    trailStep(t, 0, 0, true);
    trailStep(t, 1, 0, true);
    const sides: number[] = [];
    for (let k = 1; k <= TRAIL.steps * 3; k++) {
      const s = trailStep(t, 1 + k * (TRAIL.stride / 2), 0, false);
      if (s !== 0) sides.push(s);
    }
    expect(sides).toHaveLength(TRAIL.steps);
    expect(sides[0]).toBe(-sides[1]!);
    expect(t.wet).toBe(0);
  });

  it('no deja huellas sin haber pisado agua ni quieto', () => {
    const t = createTrail();
    for (let k = 0; k < 20; k++) expect(trailStep(t, k * 4, 0, false)).toBe(0);
    trailStep(t, 80, 0, true);
    for (let k = 0; k < 5; k++) expect(trailStep(t, 80, 0, false)).toBe(0);
  });
});
