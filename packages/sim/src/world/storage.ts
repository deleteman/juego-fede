// Pilas de objetos en struct of arrays, compartidas por todos los almacenes (mochila, silo, bodega, suelo).
// Borrar = swap-remove: la última pila ocupa el hueco. Los índices de pila no son estables entre ticks.
import type { Content } from '@barbecho/content';

export const NO_TILE = -1;

export type Storage = {
  /** Pilas en uso: las válidas son [0, count). */
  count: number;
  readonly capacity: number;
  /** Índice + 1 en `itemIds`. */
  readonly item: Uint8Array;
  readonly qty: Uint16Array;
  /** Frescura en (0, 1]; a 0 se pudre. */
  readonly freshness: Float32Array;
  /** Índice + 1 en `storeIds`. */
  readonly store: Uint8Array;
  /** Tile de una pila en el suelo; NO_TILE en los demás almacenes. */
  readonly tile: Int32Array;
  /** Evento que la creó (la cosecha): causa de lo que le pase. */
  readonly origin: Uint32Array;
  /** Registros por id, solo crecen: añadir objetos o almacenes a content no rompe un guardado. */
  readonly itemIds: string[];
  readonly storeIds: string[];
};

export function emptyStorage(capacity: number): Storage {
  return {
    count: 0,
    capacity,
    item: new Uint8Array(capacity),
    qty: new Uint16Array(capacity),
    freshness: new Float32Array(capacity),
    store: new Uint8Array(capacity),
    tile: new Int32Array(capacity),
    origin: new Uint32Array(capacity),
    itemIds: [],
    storeIds: [],
  };
}

export function createStorage(content: Pick<Content, 'storage'>): Storage {
  return emptyStorage(content.storage.maxStacks);
}

/** Guardados anteriores al almacenamiento (v < 5) cargan sin capacidad: se da la de content al ligarlos. */
export function ensureStorage(s: Storage, content: Pick<Content, 'storage'>): void {
  if (s.capacity !== 0) return;
  Object.assign(s, createStorage(content));
}

/** Índice + 1 de `id` en `ids`, añadiéndolo si es nuevo. */
export function slotOf(ids: string[], id: string): number {
  let i = ids.indexOf(id);
  if (i < 0) i = ids.push(id) - 1;
  return i + 1;
}

/** Quita la pila `i` moviendo la última a su hueco. */
export function removeStack(s: Storage, i: number): void {
  const last = s.count - 1;
  if (i !== last) {
    s.item[i] = s.item[last] ?? 0;
    s.qty[i] = s.qty[last] ?? 0;
    s.freshness[i] = s.freshness[last] ?? 0;
    s.store[i] = s.store[last] ?? 0;
    s.tile[i] = s.tile[last] ?? NO_TILE;
    s.origin[i] = s.origin[last] ?? 0;
  }
  // El hueco queda a cero: el estado en memoria es el mismo que tras guardar y cargar.
  s.item[last] = 0;
  s.qty[last] = 0;
  s.freshness[last] = 0;
  s.store[last] = 0;
  s.tile[last] = 0;
  s.origin[last] = 0;
  s.count = last;
}

/** Unidades de un almacén (para el suelo, solo las de `tile`). */
export function unitsIn(s: Storage, storeSlot: number, tile: number): number {
  let total = 0;
  for (let i = 0; i < s.count; i++) {
    if (s.store[i] === storeSlot && s.tile[i] === tile) total += s.qty[i] ?? 0;
  }
  return total;
}

/** Unidades de `itemId` en `storeId` (y `tile`), por id; 0 si alguno no está en los registros. */
export function unitsOf(s: Storage, itemId: string, storeId: string, tile: number): number {
  const itemSlot = s.itemIds.indexOf(itemId) + 1;
  const storeSlot = s.storeIds.indexOf(storeId) + 1;
  if (itemSlot === 0 || storeSlot === 0) return 0;
  let total = 0;
  for (let i = 0; i < s.count; i++) {
    if (s.item[i] === itemSlot && s.store[i] === storeSlot && s.tile[i] === tile) total += s.qty[i] ?? 0;
  }
  return total;
}
