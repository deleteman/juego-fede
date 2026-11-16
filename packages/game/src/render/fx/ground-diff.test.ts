import { createFrame, GROUND_FLAG, NODE_CROP } from '@barbecho/sim';
import { describe, expect, it } from 'vitest';
import { BURST, createGroundDiff, diffGround, type GroundDiff } from './ground-diff';

const bursts = (d: GroundDiff): number[][] => {
  const out: number[][] = [];
  for (let k = 0; k < d.burstCount; k++) out.push([d.bursts[k * 2] ?? -1, d.bursts[k * 2 + 1] ?? -1]);
  return out;
};

describe('ground-diff', () => {
  it('no dispara nada en el primer frame aunque ya haya cal o nodos', () => {
    const f = createFrame(4, 1);
    f.ground[0] = GROUND_FLAG.limed;
    f.farmCrop[1] = NODE_CROP;
    const d = createGroundDiff(4, 8);
    diffGround(d, f);
    expect(d.burstCount).toBe(0);
  });

  it('lista lo que arde y dispara ceniza al apagarse, polvo al encalar y esporas al brotar un nodo', () => {
    const f = createFrame(4, 1);
    const d = createGroundDiff(4, 8);
    f.ground[2] = GROUND_FLAG.burning;
    diffGround(d, f);
    expect(Array.from(d.burning.subarray(0, d.burningCount))).toEqual([2]);
    f.ground[2] = GROUND_FLAG.ash;
    f.ground[0] = GROUND_FLAG.limed;
    f.farmCrop[3] = NODE_CROP;
    diffGround(d, f);
    expect(d.burningCount).toBe(0);
    expect(bursts(d)).toEqual([
      [BURST.dust, 0],
      [BURST.ash, 2],
      [BURST.spores, 3],
    ]);
    diffGround(d, f);
    expect(d.burstCount).toBe(0);
  });

  it('descarta las ráfagas que no caben', () => {
    const f = createFrame(4, 1);
    const d = createGroundDiff(4, 2);
    diffGround(d, f);
    f.ground.fill(GROUND_FLAG.limed);
    diffGround(d, f);
    expect(d.burstCount).toBe(2);
  });
});
