import { describe, expect, it } from 'vitest';
import { CONTENT } from '@barbecho/content';
import { hashWorld } from '@barbecho/sim';
import { percentile, simulate } from './index';

const content = { ...CONTENT, config: { ...CONTENT.config, ticksPerDay: 50 } };

describe('simulate', () => {
  it('avanza días × ticksPerDay ticks y avisa al cerrar cada día', () => {
    const days: number[] = [];
    const world = simulate({ seed: 7, days: 3, content, onDay: (_w, d) => days.push(d) });
    expect(world.tick).toBe(150);
    expect(days).toEqual([1, 2, 3]);
  });

  it('da el mismo hash cuando se repite con el mismo seed y guion', () => {
    const script = (t: number) => (t === 0 ? ({ type: 'setMoveIntent', dx: 1, dy: 0 } as const) : null);
    const a = simulate({ seed: 3, days: 2, content, script });
    const b = simulate({ seed: 3, days: 2, content, script, onTick: () => {} });
    expect(hashWorld(a)).toBe(hashWorld(b));
    expect(a.player.x).toBeGreaterThan(0);
  });
});

describe('percentile', () => {
  it('devuelve la mediana cuando p es 0.5', () => {
    expect(percentile(Float64Array.from([5, 1, 3, 2, 4]), 0.5)).toBe(3);
  });

  it('devuelve 0 cuando no hay muestras', () => {
    expect(percentile(new Float64Array(0), 0.95)).toBe(0);
  });
});
