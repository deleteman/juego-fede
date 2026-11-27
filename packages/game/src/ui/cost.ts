// Modelo del chip de coste: el único modo de enseñar un coste en todo el juego (icono del objeto + tienes/necesitas,
// rojo si falta). Puro: lee la mochila del snapshot, que es de donde gastan estaciones y obras.
import type { Content } from '@barbecho/content';
import type { SnapshotFrame } from '@barbecho/sim';

export type Cost = { readonly item: string; readonly have: number; readonly need: number };

/** Unidades de `item` en la mochila. */
export function carried(frame: Readonly<SnapshotFrame>, content: Content, item: string): number {
  const items = Object.keys(content.items).sort();
  const index = items.indexOf(item) + 1;
  let have = 0;
  for (let j = 0; j < frame.backpackCount; j++) if (frame.bpItem[j] === index) have += frame.bpQty[j] ?? 0;
  return have;
}

export function costOf(frame: Readonly<SnapshotFrame>, content: Content, item: string, need: number): Cost {
  return { item, have: carried(frame, content, item), need };
}

export function isShort(cost: Cost): boolean {
  return cost.have < cost.need;
}

/** «2/6»: tienes/necesitas. */
export function costText(cost: Cost): string {
  return `${cost.have}/${cost.need}`;
}
