import { CONTENT } from '@barbecho/content';
import { describe, expect, it } from 'vitest';
import { corpseStage } from './corpse-view';

describe('corpse-view', () => {
  it('dibuja uno, unos pocos o el montón según la pila, y el montón justo cuando choca', () => {
    const b = CONTENT.corpses.blockAt;
    expect([0, 1, 2, b - 1, b, 255].map((n) => corpseStage(n, b))).toEqual([-1, 0, 1, 1, 2, 2]);
  });
});
