// Bloque de campos del snapshot (v12), tras las luces: las rejillas de olor, esporas y luz tal cual las lee la sim,
// para el overlay de debug. Cabecera cellsW u8 · cellsH u8 · cellTiles u8 · — ; luego MAX_FIELD_CELLS × f32 por campo
// (olor, esporas, luz), en orden de celda. Si la rejilla no cabe en MAX_FIELD_CELLS se escribe 0×0.
import { fieldScratch } from '../world/fields';
import type { World } from '../world/world';

/** 16×16 celdas: el mapa de 64×64 tiles con celdas de 4. */
export const MAX_FIELD_CELLS = 256;
const PLANE = MAX_FIELD_CELLS * 4;
export const FIELDS_BYTES = 4 + 3 * PLANE;

export type FieldView = {
  cellsW: number;
  cellsH: number;
  cellTiles: number;
  readonly smell: Float32Array;
  readonly spores: Float32Array;
  readonly light: Float32Array;
};

export function createFieldView(): FieldView {
  return {
    cellsW: 0,
    cellsH: 0,
    cellTiles: 0,
    smell: new Float32Array(MAX_FIELD_CELLS),
    spores: new Float32Array(MAX_FIELD_CELLS),
    light: new Float32Array(MAX_FIELD_CELLS),
  };
}

export function copyFieldView(from: FieldView, to: FieldView): void {
  to.cellsW = from.cellsW;
  to.cellsH = from.cellsH;
  to.cellTiles = from.cellTiles;
  to.smell.set(from.smell);
  to.spores.set(from.spores);
  to.light.set(from.light);
}

export function writeFields(view: DataView, start: number, world: World): void {
  const f = world.fields;
  const n = f.cellsW * f.cellsH;
  const fits = n > 0 && n <= MAX_FIELD_CELLS && f.smell.length === n;
  view.setUint8(start, fits ? f.cellsW : 0);
  view.setUint8(start + 1, fits ? f.cellsH : 0);
  view.setUint8(start + 2, fits ? f.cellTiles : 0);
  if (!fits) return;
  const light = fieldScratch(f).light;
  const s0 = start + 4;
  for (let i = 0; i < n; i++) {
    view.setFloat32(s0 + i * 4, f.smell[i] ?? 0, true);
    view.setFloat32(s0 + PLANE + i * 4, f.spores[i] ?? 0, true);
    view.setFloat32(s0 + 2 * PLANE + i * 4, light[i] ?? 0, true);
  }
}

export function readFields(view: DataView, start: number, out: FieldView): void {
  out.cellsW = view.getUint8(start);
  out.cellsH = view.getUint8(start + 1);
  out.cellTiles = view.getUint8(start + 2);
  const n = Math.min(out.cellsW * out.cellsH, MAX_FIELD_CELLS);
  const s0 = start + 4;
  for (let i = 0; i < n; i++) {
    out.smell[i] = view.getFloat32(s0 + i * 4, true);
    out.spores[i] = view.getFloat32(s0 + PLANE + i * 4, true);
    out.light[i] = view.getFloat32(s0 + 2 * PLANE + i * 4, true);
  }
}
