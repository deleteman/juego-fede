// Bloque projectiles del guardado (v17): u8 capacidad · u8 en vuelo y, por fila, u8 arma · 4×f64 origen y
// destino · u32 salida · u32 caída · u32 causa. Al ligarlo a content, `ensureProjectiles` ajusta la capacidad.
import { emptyProjectiles, projectileCap, type Projectiles } from '../world/projectiles';

const ROW_BYTES = 1 + 4 * 8 + 3 * 4;

export function projectilesBytes(p: Projectiles): number {
  return 2 + p.count * ROW_BYTES;
}

export function writeProjectiles(view: DataView, start: number, p: Projectiles): number {
  view.setUint8(start, projectileCap(p));
  view.setUint8(start + 1, p.count);
  let o = start + 2;
  for (let i = 0; i < p.count; i++, o += ROW_BYTES) {
    view.setUint8(o, p.weapon[i] ?? 0);
    view.setFloat64(o + 1, p.fromX[i] ?? 0, true);
    view.setFloat64(o + 9, p.fromY[i] ?? 0, true);
    view.setFloat64(o + 17, p.toX[i] ?? 0, true);
    view.setFloat64(o + 25, p.toY[i] ?? 0, true);
    view.setUint32(o + 33, p.launch[i] ?? 0, true);
    view.setUint32(o + 37, p.land[i] ?? 0, true);
    view.setUint32(o + 41, p.cause[i] ?? 0, true);
  }
  return o;
}

export function readProjectiles(view: DataView, start: number): { projectiles: Projectiles; next: number } {
  const count = view.getUint8(start + 1);
  const p = emptyProjectiles(Math.max(count, view.getUint8(start)));
  let o = start + 2;
  for (let i = 0; i < count; i++, o += ROW_BYTES) {
    p.weapon[i] = view.getUint8(o);
    p.fromX[i] = view.getFloat64(o + 1, true);
    p.fromY[i] = view.getFloat64(o + 9, true);
    p.toX[i] = view.getFloat64(o + 17, true);
    p.toY[i] = view.getFloat64(o + 25, true);
    p.launch[i] = view.getUint32(o + 33, true);
    p.land[i] = view.getUint32(o + 37, true);
    p.cause[i] = view.getUint32(o + 41, true);
  }
  p.count = count;
  return { projectiles: p, next: o };
}
