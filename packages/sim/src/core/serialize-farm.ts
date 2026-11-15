// Bloque farm del guardado (v4+), little-endian:
// width u16 · height u16 · cropIdCount u8 · [len u8 · id ascii]* ·
// por columnas, n = width·height: moisture n×f32 · tilled n×u8 · crop n×u8 · growth n×f32 ·
// dryHours n×u16 · plantEvent n×u32
import { emptyFarm, type Farm } from '../world/farm';
import { asciiBytes } from './rng';

const PER_CELL = 4 + 1 + 1 + 4 + 2 + 4;

export function farmBytes(farm: Farm): number {
  let size = 4 + 1 + farm.width * farm.height * PER_CELL;
  for (const id of farm.cropIds) size += 1 + asciiBytes(id).length;
  return size;
}

export function writeFarm(view: DataView, start: number, farm: Farm): number {
  if (farm.cropIds.length > 255) throw new Error('más de 255 cultivos en el registro de la granja');
  let o = start;
  view.setUint16(o, farm.width, true);
  view.setUint16(o + 2, farm.height, true);
  view.setUint8(o + 4, farm.cropIds.length);
  o += 5;
  for (const id of farm.cropIds) {
    const bytes = asciiBytes(id);
    view.setUint8(o++, bytes.length);
    for (const b of bytes) view.setUint8(o++, b);
  }
  const n = farm.width * farm.height;
  for (let i = 0; i < n; i++, o += 4) view.setFloat32(o, farm.moisture[i] ?? 0, true);
  for (let i = 0; i < n; i++) view.setUint8(o++, farm.tilled[i] ?? 0);
  for (let i = 0; i < n; i++) view.setUint8(o++, farm.crop[i] ?? 0);
  for (let i = 0; i < n; i++, o += 4) view.setFloat32(o, farm.growth[i] ?? 0, true);
  for (let i = 0; i < n; i++, o += 2) view.setUint16(o, farm.dryHours[i] ?? 0, true);
  for (let i = 0; i < n; i++, o += 4) view.setUint32(o, farm.plantEvent[i] ?? 0, true);
  return o;
}

export function readFarm(view: DataView, start: number): { farm: Farm; next: number } {
  let o = start;
  const farm = emptyFarm(view.getUint16(o, true), view.getUint16(o + 2, true));
  const count = view.getUint8(o + 4);
  o += 5;
  for (let c = 0; c < count; c++) {
    const len = view.getUint8(o++);
    let id = '';
    for (let k = 0; k < len; k++) id += String.fromCharCode(view.getUint8(o++));
    farm.cropIds.push(id);
  }
  const n = farm.width * farm.height;
  for (let i = 0; i < n; i++, o += 4) farm.moisture[i] = view.getFloat32(o, true);
  for (let i = 0; i < n; i++) farm.tilled[i] = view.getUint8(o++);
  for (let i = 0; i < n; i++) farm.crop[i] = view.getUint8(o++);
  for (let i = 0; i < n; i++, o += 4) farm.growth[i] = view.getFloat32(o, true);
  for (let i = 0; i < n; i++, o += 2) farm.dryHours[i] = view.getUint16(o, true);
  for (let i = 0; i < n; i++, o += 4) farm.plantEvent[i] = view.getUint32(o, true);
  return { farm, next: o };
}
