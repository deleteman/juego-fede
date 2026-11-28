import { CONTENT } from '@barbecho/content';
import { describe, expect, it } from 'vitest';
import { CUSTOM_SPRITES } from './pixel-art';
import { nearerSecond, pulsePhase } from './trap-view';

describe('piezas de trampa', () => {
  it('cada componente de content tiene su sprite propio de 16×16, y todos distintos', () => {
    const seen = new Set<string>();
    for (const id of CONTENT.componentOrder) {
      const ref = CONTENT.render.components[id];
      expect(ref, id).toBeDefined();
      const sprite = CUSTOM_SPRITES[(ref ?? '').replace('custom:', '')];
      expect(sprite, id).toBeDefined();
      expect(sprite?.length, id).toBe(16);
      for (const row of sprite ?? []) expect(row.length, `${id}: ${row}`).toBe(16);
      seen.add((sprite ?? []).join(''));
    }
    expect(seen.size).toBe(CONTENT.componentOrder.length);
  });
});

describe('nearerSecond', () => {
  it('el cable sale de la estaca del cable trampa más cercana al destino', () => {
    const a = (v: number) => Int16Array.of(v);
    // Estacas en (0, 2) y (4, 2): un foso en (6, 2) cuelga de la segunda; uno en (-2, 2), de la primera.
    expect(nearerSecond(a(0), a(2), a(4), a(2), 0, 6, 2)).toBe(true);
    expect(nearerSecond(a(0), a(2), a(4), a(2), 0, -2, 2)).toBe(false);
    // Pieza de una casilla (x2 = x): empate, sale de la primera.
    expect(nearerSecond(a(3), a(3), a(3), a(3), 0, 9, 9)).toBe(false);
  });
});

describe('pulsePhase', () => {
  it('recorre el cable de 0 a 1 y vuelve a empezar; cada cable va desfasado', () => {
    expect(pulsePhase(0, 0)).toBe(0);
    expect(pulsePhase(250, 0)).toBeCloseTo(0.5);
    expect(pulsePhase(500, 0)).toBe(0);
    expect(pulsePhase(0, 1)).not.toBe(pulsePhase(0, 0));
    for (let ms = 0; ms < 2000; ms += 37) {
      const k = pulsePhase(ms, 3);
      expect(k).toBeGreaterThanOrEqual(0);
      expect(k).toBeLessThan(1);
    }
  });
});
