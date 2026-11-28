// Bloque corpses del guardado (v24): u16 width · u16 height · u32 pilas y, por pila, u32 tile · u8 cadáveres ·
// u32 última muerte. Lo que choca (`trees.heaped`) no viaja: `ensureCorpses` lo rehace al cargar.
import { emptyCorpses, type Corpses } from '../world/corpses';

const ROW_BYTES = 9;

export function corpsesBytes(c: Corpses): number {
  return 8 + c.count * ROW_BYTES;
}

export function writeCorpses(view: DataView, start: number, c: Corpses): number {
  view.setUint16(start, c.width, true);
  view.setUint16(start + 2, c.height, true);
  view.setUint32(start + 4, c.count, true);
  let o = start + 8;
  for (let i = 0; i < c.pile.length; i++) {
    const pile = c.pile[i] ?? 0;
    if (pile === 0) continue;
    view.setUint32(o, i, true);
    view.setUint8(o + 4, pile);
    view.setUint32(o + 5, c.event[i] ?? 0, true);
    o += ROW_BYTES;
  }
  return o;
}

export function readCorpses(view: DataView, start: number): { corpses: Corpses; next: number } {
  const c = emptyCorpses(view.getUint16(start, true), view.getUint16(start + 2, true));
  const count = view.getUint32(start + 4, true);
  let o = start + 8;
  for (let k = 0; k < count; k++, o += ROW_BYTES) {
    const i = view.getUint32(o, true);
    if (i >= c.pile.length) throw new Error('pila de cadáveres fuera del mapa');
    c.pile[i] = view.getUint8(o + 4);
    c.event[i] = view.getUint32(o + 5, true);
  }
  c.count = count;
  return { corpses: c, next: o };
}
