import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { createRng, seedStream, xoshiroNext, type RngStates } from './rng';

describe('rng', () => {
  it('reproduce la secuencia de referencia de xoshiro128** cuando el estado es [1,2,3,4]', () => {
    const s = Uint32Array.of(1, 2, 3, 4);
    expect([xoshiroNext(s), xoshiroNext(s), xoshiroNext(s), xoshiroNext(s)]).toEqual([11520, 0, 5927040, 70819200]);
  });

  it('da la misma secuencia cuando seed y nombre coinciden', () => {
    expect(seedStream(7, 'zombies')).toEqual(seedStream(7, 'zombies'));
  });

  it('da secuencias distintas cuando cambia el nombre o el seed', () => {
    expect(seedStream(7, 'zombies')).not.toEqual(seedStream(7, 'farm'));
    expect(seedStream(7, 'zombies')).not.toEqual(seedStream(8, 'zombies'));
  });

  it('no altera una secuencia cuando otro sistema tira de la suya', () => {
    const solo = createRng(7, new Map()).for('zombies');
    const expected = [solo.nextU32(), solo.nextU32(), solo.nextU32()];

    const rng = createRng(7, new Map());
    const zombies = rng.for('zombies');
    const got = [zombies.nextU32()];
    rng.for('farm').nextU32();
    got.push(zombies.nextU32(), zombies.nextU32());
    expect(got).toEqual(expected);
  });

  it('continúa la secuencia desde el World cuando se crea otro Rng sobre los mismos estados', () => {
    const states: RngStates = new Map();
    createRng(7, states).for('zombies').nextU32();
    const saved = states.get('zombies');
    expect(saved).toBeDefined();
    const expected = xoshiroNext(Uint32Array.from(saved ?? []));
    expect(createRng(7, states).for('zombies').nextU32()).toBe(expected);
  });

  it('mantiene nextFloat en [0,1) y nextInt en [0,n) cuando el seed es cualquiera', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 0xffffffff }), fc.integer({ min: 1, max: 1000 }), (seed, n) => {
        const r = createRng(seed, new Map()).for('p');
        const f = r.nextFloat();
        const i = r.nextInt(n);
        return f >= 0 && f < 1 && Number.isInteger(i) && i >= 0 && i < n;
      }),
    );
  });
});
