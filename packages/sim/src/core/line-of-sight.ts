// Línea de tiles entre dos puntos (Bresenham) sobre la capa `blocked` del terreno. Sin asignaciones.
import type { Content } from '@barbecho/content';

type Terrain = Content['terrain'];

/**
 * Tiles bloqueados en la línea de (x0, y0) a (x1, y1), en tiles, sin contar los extremos:
 * una pared ilumina y se oye por su cara. Deja de contar al llegar a `limit`.
 */
export function wallsBetween(terrain: Terrain, x0: number, y0: number, x1: number, y1: number, limit: number): number {
  let x = Math.floor(x0);
  let y = Math.floor(y0);
  const tx = Math.floor(x1);
  const ty = Math.floor(y1);
  const dx = Math.abs(tx - x);
  const dy = -Math.abs(ty - y);
  const sx = x < tx ? 1 : -1;
  const sy = y < ty ? 1 : -1;
  const { width, height, blocked } = terrain;
  let err = dx + dy;
  let walls = 0;
  while (x !== tx || y !== ty) {
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
    if (x === tx && y === ty) break;
    if (x >= 0 && y >= 0 && x < width && y < height && blocked[y * width + x] === 1) {
      walls++;
      if (walls >= limit) return walls;
    }
  }
  return walls;
}
