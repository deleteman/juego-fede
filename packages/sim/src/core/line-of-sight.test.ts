import { describe, expect, it } from 'vitest';
import { contentWithWalls } from '../../tests/builders';
import { wallsBetween } from './line-of-sight';

const { terrain } = contentWithWalls(16, 16, [
  [5, 3],
  [6, 3],
  [5, 8],
]);

describe('line-of-sight', () => {
  it('no cuenta muros cuando la línea está despejada', () => {
    expect(wallsBetween(terrain, 0.5, 0.5, 15.5, 0.5, 9)).toBe(0);
  });

  it('cuenta los muros que cruza la línea cuando hay varios seguidos', () => {
    expect(wallsBetween(terrain, 0.5, 3.5, 12.5, 3.5, 9)).toBe(2);
  });

  it('no cuenta los extremos cuando el origen o el destino son muro', () => {
    expect(wallsBetween(terrain, 5.5, 8.5, 5.5, 12.5, 9)).toBe(0);
    expect(wallsBetween(terrain, 5.5, 12.5, 5.5, 8.5, 9)).toBe(0);
  });

  it('deja de contar al llegar al límite', () => {
    expect(wallsBetween(terrain, 0.5, 3.5, 12.5, 3.5, 1)).toBe(1);
  });

  it('da lo mismo en un sentido que en el otro cuando la línea es recta', () => {
    expect(wallsBetween(terrain, 12.5, 3.5, 0.5, 3.5, 9)).toBe(2);
  });
});
