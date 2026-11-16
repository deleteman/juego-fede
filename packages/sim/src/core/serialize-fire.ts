// Bloque fire del guardado (v12+), little-endian:
// width u16 · height u16 · cap u16 · episode u32 · burned u32 · steps u32
// · por tile: left u16 · kind u8 · cause u32 · ash u16 · count u16 · burning u16×count
import { emptyFire, type Fire } from '../world/fire';

const HEAD = 2 + 2 + 2 + 4 + 4 + 4;
const PER_TILE = 2 + 1 + 4 + 2;

export function fireBytes(f: Fire): number {
  return HEAD + f.width * f.height * PER_TILE + 2 + f.count * 2;
}

export function writeFire(view: DataView, start: number, f: Fire): number {
  let o = start;
  view.setUint16(o, f.width, true);
  view.setUint16(o + 2, f.height, true);
  view.setUint16(o + 4, f.burning.length, true);
  view.setUint32(o + 6, f.episode, true);
  view.setUint32(o + 10, f.burned, true);
  view.setUint32(o + 14, f.steps, true);
  o += HEAD;
  const n = f.width * f.height;
  for (let i = 0; i < n; i++, o += PER_TILE) {
    view.setUint16(o, f.left[i] ?? 0, true);
    view.setUint8(o + 2, f.kind[i] ?? 0);
    view.setUint32(o + 3, f.cause[i] ?? 0, true);
    view.setUint16(o + 7, f.ash[i] ?? 0, true);
  }
  view.setUint16(o, f.count, true);
  o += 2;
  for (let b = 0; b < f.count; b++, o += 2) view.setUint16(o, f.burning[b] ?? 0, true);
  return o;
}

export function readFire(view: DataView, start: number): { fire: Fire; next: number } {
  let o = start;
  const width = view.getUint16(o, true);
  const height = view.getUint16(o + 2, true);
  const cap = view.getUint16(o + 4, true);
  const f = emptyFire(width, height, cap);
  f.episode = view.getUint32(o + 6, true);
  f.burned = view.getUint32(o + 10, true);
  f.steps = view.getUint32(o + 14, true);
  o += HEAD;
  const n = width * height;
  for (let i = 0; i < n; i++, o += PER_TILE) {
    f.left[i] = view.getUint16(o, true);
    f.kind[i] = view.getUint8(o + 2);
    f.cause[i] = view.getUint32(o + 3, true);
    const ash = view.getUint16(o + 7, true);
    f.ash[i] = ash;
    if (ash > 0) f.ashCount++;
  }
  const count = view.getUint16(o, true);
  o += 2;
  if (count > cap) throw new RangeError('más casillas ardiendo que su capacidad');
  for (let b = 0; b < count; b++, o += 2) f.burning[b] = view.getUint16(o, true);
  f.count = count;
  return { fire: f, next: o };
}
