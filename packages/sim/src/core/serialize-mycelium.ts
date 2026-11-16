// Bloque mycelium del guardado (v11+), little-endian:
// width u16 · height u16 · nodeCap u16 · lastSprout u32 · spore f32×(width·height)
// · nodeCount u16 · por nodo: tile u16 · event u32
// v12+: · lime u16×(width·height) (horas de cal por tile)
import { emptyMycelium, type Mycelium } from '../world/mycelium';

const HEAD = 2 + 2 + 2 + 4;
const PER_NODE = 2 + 4;

export function myceliumBytes(m: Mycelium): number {
  return HEAD + m.width * m.height * 6 + 2 + m.nodeCount * PER_NODE;
}

export function writeMycelium(view: DataView, start: number, m: Mycelium): number {
  let o = start;
  view.setUint16(o, m.width, true);
  view.setUint16(o + 2, m.height, true);
  view.setUint16(o + 4, m.nodeTile.length, true);
  view.setUint32(o + 6, m.lastSprout, true);
  o += HEAD;
  const n = m.width * m.height;
  for (let i = 0; i < n; i++, o += 4) view.setFloat32(o, m.spore[i] ?? 0, true);
  view.setUint16(o, m.nodeCount, true);
  o += 2;
  for (let k = 0; k < m.nodeCount; k++, o += PER_NODE) {
    view.setUint16(o, m.nodeTile[k] ?? 0, true);
    view.setUint32(o + 2, m.nodeEvent[k] ?? 0, true);
  }
  for (let i = 0; i < n; i++, o += 2) view.setUint16(o, m.lime[i] ?? 0, true);
  return o;
}

export function readMycelium(view: DataView, start: number, version: number): { mycelium: Mycelium; next: number } {
  let o = start;
  const width = view.getUint16(o, true);
  const height = view.getUint16(o + 2, true);
  const cap = view.getUint16(o + 4, true);
  const lastSprout = view.getUint32(o + 6, true);
  o += HEAD;
  const m = emptyMycelium(width, height, cap);
  m.lastSprout = lastSprout;
  const n = width * height;
  for (let i = 0; i < n; i++, o += 4) m.spore[i] = view.getFloat32(o, true);
  const count = view.getUint16(o, true);
  o += 2;
  if (count > cap) throw new RangeError('más nodos que su capacidad');
  for (let k = 0; k < count; k++, o += PER_NODE) {
    m.nodeTile[k] = view.getUint16(o, true);
    m.nodeEvent[k] = view.getUint32(o + 2, true);
  }
  m.nodeCount = count;
  if (version >= 12) {
    for (let i = 0; i < n; i++, o += 2) {
      const h = view.getUint16(o, true);
      m.lime[i] = h;
      if (h > 0) m.limeCount++;
    }
  }
  return { mycelium: m, next: o };
}
