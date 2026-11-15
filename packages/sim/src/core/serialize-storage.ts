// Bloque storage del guardado (v5+), little-endian:
// capacity u16 · itemIdCount u8 · [len u8 · ascii]* · storeIdCount u8 · [len u8 · ascii]* · count u16 ·
// por pila: item u8 · qty u16 · freshness f32 · store u8 · tile i32 · origin u32
import { emptyStorage, type Storage } from '../world/storage';
import { asciiBytes } from './rng';

const PER_STACK = 1 + 2 + 4 + 1 + 4 + 4;

export function idsBytes(ids: readonly string[]): number {
  let size = 1;
  for (const id of ids) size += 1 + asciiBytes(id).length;
  return size;
}

export function storageBytes(s: Storage): number {
  return 2 + idsBytes(s.itemIds) + idsBytes(s.storeIds) + 2 + s.count * PER_STACK;
}

export function writeIds(view: DataView, o: number, ids: readonly string[]): number {
  if (ids.length > 255) throw new Error('más de 255 ids en un registro de almacenamiento');
  view.setUint8(o++, ids.length);
  for (const id of ids) {
    const bytes = asciiBytes(id);
    view.setUint8(o++, bytes.length);
    for (const b of bytes) view.setUint8(o++, b);
  }
  return o;
}

export function readIds(view: DataView, o: number, out: string[]): number {
  const count = view.getUint8(o++);
  for (let c = 0; c < count; c++) {
    const len = view.getUint8(o++);
    let id = '';
    for (let k = 0; k < len; k++) id += String.fromCharCode(view.getUint8(o++));
    out.push(id);
  }
  return o;
}

export function writeStorage(view: DataView, start: number, s: Storage): number {
  let o = start;
  view.setUint16(o, s.capacity, true);
  o = writeIds(view, o + 2, s.itemIds);
  o = writeIds(view, o, s.storeIds);
  view.setUint16(o, s.count, true);
  o += 2;
  for (let i = 0; i < s.count; i++) {
    view.setUint8(o, s.item[i] ?? 0);
    view.setUint16(o + 1, s.qty[i] ?? 0, true);
    view.setFloat32(o + 3, s.freshness[i] ?? 0, true);
    view.setUint8(o + 7, s.store[i] ?? 0);
    view.setInt32(o + 8, s.tile[i] ?? -1, true);
    view.setUint32(o + 12, s.origin[i] ?? 0, true);
    o += PER_STACK;
  }
  return o;
}

export function readStorage(view: DataView, start: number): { storage: Storage; next: number } {
  const s = emptyStorage(view.getUint16(start, true));
  let o = readIds(view, start + 2, s.itemIds);
  o = readIds(view, o, s.storeIds);
  const count = view.getUint16(o, true);
  o += 2;
  if (count > s.capacity) throw new RangeError('más pilas que capacidad');
  for (let i = 0; i < count; i++) {
    s.item[i] = view.getUint8(o);
    s.qty[i] = view.getUint16(o + 1, true);
    s.freshness[i] = view.getFloat32(o + 3, true);
    s.store[i] = view.getUint8(o + 7);
    s.tile[i] = view.getInt32(o + 8, true);
    s.origin[i] = view.getUint32(o + 12, true);
    o += PER_STACK;
  }
  s.count = count;
  return { storage: s, next: o };
}
