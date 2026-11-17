import { describe, expect, it } from 'vitest';
import { buildPuddleRects, createPuddleRects, jitterW, jitterX, jitterY, type PuddleRects } from './puddle-shape';

const T = 16;
const covered = (r: PuddleRects, px: number, py: number): boolean => {
  for (let k = 0; k < r.count; k++) {
    const x = r.rects[k * 4] ?? 0;
    const y = r.rects[k * 4 + 1] ?? 0;
    const w = r.rects[k * 4 + 2] ?? 0;
    const h = r.rects[k * 4 + 3] ?? 0;
    if (px >= x && px < x + w && py >= y && py < y + h) return true;
  }
  return false;
};

describe('puddle-shape', () => {
  it('no pinta nada sin charcos', () => {
    const out = createPuddleRects(64, 8);
    buildPuddleRects(out, new Uint8Array(16), 4, 4, T);
    expect(out.count).toBe(0);
  });

  it('pinta un charco pequeño dentro de su casilla y sin brillo', () => {
    const levels = new Uint8Array(16);
    levels[5] = 1;
    const out = createPuddleRects(64, 8);
    buildPuddleRects(out, levels, 4, 4, T);
    expect(out.count).toBeGreaterThan(4);
    expect(out.glintCount).toBe(0);
    expect(covered(out, T + T / 2 + jitterX(5), T + T / 2 + jitterY(5))).toBe(true);
  });

  it('une un bloque de 2×2 sin hueco en el centro ni entre vecinos', () => {
    const levels = new Uint8Array(16);
    for (const i of [5, 6, 9, 10]) levels[i] = 1;
    const out = createPuddleRects(256, 8);
    buildPuddleRects(out, levels, 4, 4, T);
    // La esquina común de las cuatro casillas, y los puntos medios entre vecinos.
    expect(covered(out, 2 * T, 2 * T)).toBe(true);
    expect(covered(out, 2 * T, T + T / 2)).toBe(true);
    expect(covered(out, T + T / 2, 2 * T)).toBe(true);
  });

  it('varía tamaño y centro por casilla de forma estable', () => {
    const xs = new Set<number>();
    const ws = new Set<number>();
    for (let i = 0; i < 64; i++) {
      xs.add(jitterX(i));
      ws.add(jitterW(i));
      expect(Math.abs(jitterX(i))).toBeLessThanOrEqual(2);
      expect(Math.abs(jitterY(i))).toBeLessThanOrEqual(2);
      expect(Math.abs(jitterW(i))).toBeLessThanOrEqual(3);
    }
    expect(xs.size).toBeGreaterThan(3);
    expect(ws.size).toBeGreaterThan(4);
    expect(jitterW(17)).toBe(jitterW(17));
  });
});
