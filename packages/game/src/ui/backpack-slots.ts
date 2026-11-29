// Ranuras de la mochila en el HUD: el snapshot da una entrada por objeto (unidades sumadas); aquí se reparte cada
// objeto en ranuras de `stackSize` (25 de chatarra = una de 20 y otra de 5), como las cuenta la sim. Puro, sin `new`.
import type { SnapshotFrame } from '@barbecho/sim';

export type BackpackSlots = {
  count: number;
  /** Índice de objeto del snapshot (bpItem), unidades y frescura (0–255) de cada ranura. */
  readonly item: Uint8Array;
  readonly qty: Uint16Array;
  readonly fresh: Uint8Array;
};

export function createBackpackSlots(slots: number): BackpackSlots {
  return { count: 0, item: new Uint8Array(slots), qty: new Uint16Array(slots), fresh: new Uint8Array(slots) };
}

/** Rellena `out` con las ranuras del frame; las llenas primero y el resto de cada objeto en la última suya. */
export function fillBackpackSlots(frame: Readonly<SnapshotFrame>, stackSize: number, out: BackpackSlots): void {
  const max = out.item.length;
  let n = 0;
  for (let j = 0; j < frame.backpackCount && n < max; j++) {
    let left = frame.bpQty[j] ?? 0;
    while (left > 0 && n < max) {
      const q = Math.min(left, stackSize);
      out.item[n] = frame.bpItem[j] ?? 0;
      out.qty[n] = q;
      out.fresh[n] = frame.bpFresh[j] ?? 0;
      left -= q;
      n++;
    }
  }
  out.count = n;
}
