import { createFrame } from '@barbecho/sim';
import { describe, expect, it } from 'vitest';
import { createBackpackSlots, fillBackpackSlots } from './backpack-slots';

function frameWith(entries: [number, number][]) {
  const f = createFrame(1, 1);
  entries.forEach(([item, qty], j) => {
    f.bpItem[j] = item;
    f.bpQty[j] = qty;
    f.bpFresh[j] = 200;
  });
  f.backpackCount = entries.length;
  return f;
}

describe('backpack-slots', () => {
  it('reparte un objeto en ranuras de stackSize cuando pasa de una', () => {
    const out = createBackpackSlots(8);
    fillBackpackSlots(
      frameWith([
        [3, 25],
        [5, 4],
      ]),
      20,
      out,
    );
    expect(out.count).toBe(3);
    expect(Array.from(out.item.slice(0, 3))).toEqual([3, 3, 5]);
    expect(Array.from(out.qty.slice(0, 3))).toEqual([20, 5, 4]);
  });

  it('no pasa del número de ranuras del HUD', () => {
    const out = createBackpackSlots(2);
    fillBackpackSlots(frameWith([[1, 60]]), 20, out);
    expect(out.count).toBe(2);
  });
});
