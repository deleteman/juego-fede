import { CONTENT } from '@barbecho/content';
import { createFrame } from '@barbecho/sim';
import { describe, expect, it } from 'vitest';
import { carried, costOf, costText, isShort } from './cost';

const items = Object.keys(CONTENT.items).sort();

function frameWith(backpack: [string, number][]): ReturnType<typeof createFrame> {
  const f = createFrame(1, 1);
  backpack.forEach(([id, qty], j) => {
    f.bpItem[j] = items.indexOf(id) + 1;
    f.bpQty[j] = qty;
  });
  f.backpackCount = backpack.length;
  return f;
}

describe('cost', () => {
  it('suma todas las pilas del objeto en la mochila', () => {
    expect(
      carried(
        frameWith([
          ['firewood', 2],
          ['scrap', 5],
          ['firewood', 1],
        ]),
        CONTENT,
        'firewood',
      ),
    ).toBe(3);
    expect(carried(frameWith([]), CONTENT, 'firewood')).toBe(0);
  });

  it('dice tienes/necesitas y falta solo si tienes menos', () => {
    const short = costOf(frameWith([['firewood', 2]]), CONTENT, 'firewood', 6);
    expect(costText(short)).toBe('2/6');
    expect(isShort(short)).toBe(true);
    expect(isShort(costOf(frameWith([['firewood', 6]]), CONTENT, 'firewood', 6))).toBe(false);
  });
});
