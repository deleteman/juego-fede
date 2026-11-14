import { describe, expect, it } from 'vitest';
import { createFrameStats, createFrameSummary } from './frame-stats';

describe('frame-stats', () => {
  it('promedia fps y render cuando se vacía la ventana', () => {
    const stats = createFrameStats();
    stats.push(16, 2);
    stats.push(17, 4);
    const out = createFrameSummary();
    expect(stats.flush(out)).toBe(true);
    expect(out.fps).toBeCloseTo(1000 / 16.5);
    expect(out.renderMs).toBe(3);
    expect(out.renderMsMax).toBe(4);
  });

  it('no resume cuando no hubo frames desde el último flush', () => {
    const stats = createFrameStats();
    stats.push(16, 1);
    stats.flush(createFrameSummary());
    expect(stats.flush(createFrameSummary())).toBe(false);
  });
});
