import { describe, expect, it } from 'vitest';
import { AIM_PX_PER_TILE, AIM_START_PX, aimPoint, SWIPE_MAX_MS, SWIPE_MIN_PX, swipeDir } from './gestures';

describe('gestures', () => {
  it('da la dirección unitaria cuando el trazo es largo y rápido', () => {
    const out = { x: 0, y: 0 };
    expect(swipeDir(100, 100, 100 + SWIPE_MIN_PX * 2, 100, 120, out)).toBe(true);
    expect(out).toEqual({ x: 1, y: 0 });
    expect(swipeDir(0, 0, -30, -40, 100, out)).toBe(true);
    expect([out.x, out.y]).toEqual([-0.6, -0.8]);
  });

  it('no es swipe cuando es un toque, un trazo corto o uno lento', () => {
    const out = { x: 9, y: 9 };
    expect(swipeDir(0, 0, 2, 1, 50, out)).toBe(false);
    expect(swipeDir(0, 0, SWIPE_MIN_PX - 1, 0, 50, out)).toBe(false);
    expect(swipeDir(0, 0, 100, 0, SWIPE_MAX_MS + 1, out)).toBe(false);
    expect(out).toEqual({ x: 9, y: 9 });
  });

  it('no apunta hasta que el arrastre pasa del umbral', () => {
    expect(aimPoint(5, 5, AIM_START_PX - 1, 0, 8, { x: 0, y: 0 })).toBe(false);
  });

  it('apunta en la dirección del arrastre, más lejos cuanto más se arrastra y sin pasar del alcance', () => {
    const out = { x: 0, y: 0 };
    expect(aimPoint(5, 5, 0, AIM_START_PX, 8, out)).toBe(true);
    expect(out).toEqual({ x: 5, y: 6 });
    aimPoint(5, 5, AIM_START_PX + 3 * AIM_PX_PER_TILE, 0, 8, out);
    expect(out).toEqual({ x: 9, y: 5 });
    aimPoint(5, 5, -1000, 0, 8, out);
    expect(out).toEqual({ x: -3, y: 5 });
  });
});
