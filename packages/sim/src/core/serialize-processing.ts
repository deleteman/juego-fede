// Bloque processing del guardado (v6+), little-endian:
// stationIdCount u8 · [len u8 · ascii]* · recipeIdCount u8 · [len u8 · ascii]* · count u8 ·
// por trabajo: station u8 · recipe u8 · doneTick u32 · origin u32
import { createProcessing, MAX_JOBS, type Processing } from '../world/processing';
import { idsBytes, readIds, writeIds } from './serialize-storage';

const PER_JOB = 1 + 1 + 4 + 4;

export function processingBytes(p: Processing): number {
  return idsBytes(p.stationIds) + idsBytes(p.recipeIds) + 1 + p.count * PER_JOB;
}

export function writeProcessing(view: DataView, start: number, p: Processing): number {
  let o = writeIds(view, start, p.stationIds);
  o = writeIds(view, o, p.recipeIds);
  view.setUint8(o++, p.count);
  for (let i = 0; i < p.count; i++) {
    view.setUint8(o, p.station[i] ?? 0);
    view.setUint8(o + 1, p.recipe[i] ?? 0);
    view.setUint32(o + 2, p.doneTick[i] ?? 0, true);
    view.setUint32(o + 6, p.origin[i] ?? 0, true);
    o += PER_JOB;
  }
  return o;
}

export function readProcessing(view: DataView, start: number): { processing: Processing; next: number } {
  const p = createProcessing();
  let o = readIds(view, start, p.stationIds);
  o = readIds(view, o, p.recipeIds);
  const count = view.getUint8(o++);
  if (count > MAX_JOBS) throw new RangeError('más trabajos que MAX_JOBS');
  for (let i = 0; i < count; i++) {
    p.station[i] = view.getUint8(o);
    p.recipe[i] = view.getUint8(o + 1);
    p.doneTick[i] = view.getUint32(o + 2, true);
    p.origin[i] = view.getUint32(o + 6, true);
    o += PER_JOB;
  }
  p.count = count;
  return { processing: p, next: o };
}
