import { CONTENT } from '@barbecho/content';
import { describe, expect, it } from 'vitest';
import { TILE } from '../app';
import { DEPTH, MOVER_BIAS, ySort, ySortFrame } from './depth';

const WORLD = CONTENT.terrain.height * TILE;

describe('depth', () => {
  it('pone delante lo que tiene la base más abajo, píxel a píxel', () => {
    for (let y = 1; y <= WORLD; y++) expect(ySort(y)).toBeGreaterThan(ySort(y - 1));
    // Sin hoja montada, un frame llega hasta el borde de abajo del tile.
    expect(ySortFrame(3 * TILE, 0)).toBe(ySort(4 * TILE));
  });

  it('ordena entre las sombras y el marco del objetivo cuando la base está dentro o fuera del mapa', () => {
    for (const y of [-TILE, 0, WORLD / 2, WORLD, WORLD + TILE]) {
      expect(ySort(y)).toBeGreaterThan(DEPTH.shadows);
      expect(ySort(y) + MOVER_BIAS).toBeLessThan(DEPTH.target);
    }
  });

  it('da el empate al que se mueve sin saltarse un píxel', () => {
    expect(ySort(100) + MOVER_BIAS).toBeGreaterThan(ySort(100));
    expect(ySort(100) + MOVER_BIAS).toBeLessThan(ySort(101));
  });
});
