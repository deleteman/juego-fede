import { describe, expect, it } from 'vitest';
import { createEmitter, type SimEvent } from './events';

describe('events', () => {
  it('asigna ids crecientes y el tick actual cuando se emite', () => {
    const clock = { tick: 3, nextEventId: 10 };
    const sink: SimEvent[] = [];
    const emit = createEmitter(clock, sink);
    const first = emit({ type: 'a', actors: [1], cause: null });
    const second = emit({ type: 'b', actors: [], cause: first });
    expect([first, second, clock.nextEventId]).toEqual([10, 11, 12]);
    expect(sink).toEqual([
      { id: 10, tick: 3, type: 'a', actors: [1], cause: null },
      { id: 11, tick: 3, type: 'b', actors: [], cause: 10 },
    ]);
  });
});
