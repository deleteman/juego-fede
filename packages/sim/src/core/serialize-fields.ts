// Bloque fields del guardado (v8+), little-endian:
// cellsW u16 · cellsH u16 · cellTiles u8 · pulseCap u16 · lightCap u16
// · smell f32×(cellsW·cellsH) · spores f32×(cellsW·cellsH)
// · soundCount u16 · por pulso: x f32 · y f32 · level f32 · radius f32 · age u16 · cause u32
// · lightCount u16 · por fuente: x f32 · y f32 · level f32 · radius f32 · cause u32
// La rejilla de luz es derivada (FieldScratch): no se guarda; se recalcula en el primer tick tras cargar.
import { emptyFields, type Fields } from '../world/fields';

const HEAD = 2 + 2 + 1 + 2 + 2;
const PER_PULSE = 4 * 4 + 2 + 4;
const PER_LIGHT = 4 * 4 + 4;

export function fieldsBytes(f: Fields): number {
  const n = f.cellsW * f.cellsH;
  return HEAD + 2 * n * 4 + 2 + f.soundCount * PER_PULSE + 2 + f.lightCount * PER_LIGHT;
}

export function writeFields(view: DataView, start: number, f: Fields): number {
  let o = start;
  view.setUint16(o, f.cellsW, true);
  view.setUint16(o + 2, f.cellsH, true);
  view.setUint8(o + 4, f.cellTiles);
  view.setUint16(o + 5, f.soundLevel.length, true);
  view.setUint16(o + 7, f.lightLevel.length, true);
  o += HEAD;
  const n = f.cellsW * f.cellsH;
  for (let i = 0; i < n; i++, o += 4) view.setFloat32(o, f.smell[i] ?? 0, true);
  for (let i = 0; i < n; i++, o += 4) view.setFloat32(o, f.spores[i] ?? 0, true);
  view.setUint16(o, f.soundCount, true);
  o += 2;
  for (let i = 0; i < f.soundCount; i++, o += PER_PULSE) {
    view.setFloat32(o, f.soundX[i] ?? 0, true);
    view.setFloat32(o + 4, f.soundY[i] ?? 0, true);
    view.setFloat32(o + 8, f.soundLevel[i] ?? 0, true);
    view.setFloat32(o + 12, f.soundRadius[i] ?? 0, true);
    view.setUint16(o + 16, f.soundAge[i] ?? 0, true);
    view.setUint32(o + 18, f.soundCause[i] ?? 0, true);
  }
  view.setUint16(o, f.lightCount, true);
  o += 2;
  for (let i = 0; i < f.lightCount; i++, o += PER_LIGHT) {
    view.setFloat32(o, f.lightX[i] ?? 0, true);
    view.setFloat32(o + 4, f.lightY[i] ?? 0, true);
    view.setFloat32(o + 8, f.lightLevel[i] ?? 0, true);
    view.setFloat32(o + 12, f.lightRadius[i] ?? 0, true);
    view.setUint32(o + 16, f.lightCause[i] ?? 0, true);
  }
  return o;
}

export function readFields(view: DataView, start: number): { fields: Fields; next: number } {
  let o = start;
  const cellsW = view.getUint16(o, true);
  const cellsH = view.getUint16(o + 2, true);
  const cellTiles = view.getUint8(o + 4);
  const pulseCap = view.getUint16(o + 5, true);
  const lightCap = view.getUint16(o + 7, true);
  o += HEAD;
  const f = emptyFields(cellsW, cellsH, cellTiles, pulseCap, lightCap);
  const n = cellsW * cellsH;
  for (let i = 0; i < n; i++, o += 4) f.smell[i] = view.getFloat32(o, true);
  for (let i = 0; i < n; i++, o += 4) f.spores[i] = view.getFloat32(o, true);
  const sounds = view.getUint16(o, true);
  o += 2;
  if (sounds > pulseCap) throw new RangeError('más sonidos que su capacidad');
  for (let i = 0; i < sounds; i++, o += PER_PULSE) {
    f.soundX[i] = view.getFloat32(o, true);
    f.soundY[i] = view.getFloat32(o + 4, true);
    f.soundLevel[i] = view.getFloat32(o + 8, true);
    f.soundRadius[i] = view.getFloat32(o + 12, true);
    f.soundAge[i] = view.getUint16(o + 16, true);
    f.soundCause[i] = view.getUint32(o + 18, true);
  }
  f.soundCount = sounds;
  const lights = view.getUint16(o, true);
  o += 2;
  if (lights > lightCap) throw new RangeError('más luces que su capacidad');
  for (let i = 0; i < lights; i++, o += PER_LIGHT) {
    f.lightX[i] = view.getFloat32(o, true);
    f.lightY[i] = view.getFloat32(o + 4, true);
    f.lightLevel[i] = view.getFloat32(o + 8, true);
    f.lightRadius[i] = view.getFloat32(o + 12, true);
    f.lightCause[i] = view.getUint32(o + 16, true);
  }
  f.lightCount = lights;
  return { fields: f, next: o };
}
