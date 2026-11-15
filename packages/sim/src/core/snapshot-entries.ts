// Tablas agregadas del snapshot (mochila y almacenes fijos): una entrada por (almacén, objeto).

/** Mochila y almacenes: entradas de 6 bytes (store u8 · item u8 · fresh u8 · — · qty u16). */
export const ENTRY = 6;

/**
 * Suma `qty` a la entrada (store, item) de una tabla agregada de entradas ENTRY y se queda con la
 * frescura más baja (lo que se estropea antes). Devuelve el nuevo número de entradas.
 */
export function aggregate(
  view: DataView,
  start: number,
  max: number,
  count: number,
  store: number,
  item: number,
  fresh: number,
  qty: number,
): number {
  let at = start;
  let j = 0;
  for (; j < count; j++, at += ENTRY) if (view.getUint8(at) === store && view.getUint8(at + 1) === item) break;
  if (j === count) {
    if (count === max) return count;
    view.setUint8(at, store);
    view.setUint8(at + 1, item);
    view.setUint8(at + 2, fresh);
    view.setUint8(at + 3, 0);
    view.setUint16(at + 4, 0, true);
    count++;
  }
  view.setUint8(at + 2, Math.min(view.getUint8(at + 2), fresh));
  view.setUint16(at + 4, Math.min(0xffff, view.getUint16(at + 4, true) + qty), true);
  return count;
}
