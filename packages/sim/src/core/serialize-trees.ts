// Bloque trees del guardado (v19): u16 width · u16 height · u32 bases golpeadas y, por base, u32 tile · u8 golpes.
// Solo viaja `chopped`; `ensureTrees` rehace al cargar lo despejado, blocked y la sombra desde content.
import { emptyTrees, type Trees } from '../world/trees';

const ROW_BYTES = 5;

function hitCount(t: Trees): number {
  let k = 0;
  for (let i = 0; i < t.chopped.length; i++) if ((t.chopped[i] ?? 0) !== 0) k++;
  return k;
}

export function treesBytes(t: Trees): number {
  return 8 + hitCount(t) * ROW_BYTES;
}

export function writeTrees(view: DataView, start: number, t: Trees): number {
  view.setUint16(start, t.width, true);
  view.setUint16(start + 2, t.height, true);
  view.setUint32(start + 4, hitCount(t), true);
  let o = start + 8;
  for (let i = 0; i < t.chopped.length; i++) {
    const c = t.chopped[i] ?? 0;
    if (c === 0) continue;
    view.setUint32(o, i, true);
    view.setUint8(o + 4, c);
    o += ROW_BYTES;
  }
  return o;
}

export function readTrees(view: DataView, start: number): { trees: Trees; next: number } {
  const t = emptyTrees(view.getUint16(start, true), view.getUint16(start + 2, true));
  const count = view.getUint32(start + 4, true);
  let o = start + 8;
  for (let k = 0; k < count; k++, o += ROW_BYTES) {
    const i = view.getUint32(o, true);
    if (i < t.chopped.length) t.chopped[i] = view.getUint8(o + 4);
  }
  return { trees: t, next: o };
}
