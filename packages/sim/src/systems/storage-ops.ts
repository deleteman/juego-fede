// Operaciones sobre pilas que usan la cosecha y el comando move: meter, fusionar y sacar unidades.
import type { Store } from '@barbecho/content';
import type { TickCtx } from '../tick';
import { NO_TILE, removeStack, slotOf, unitsIn, type Storage } from '../world/storage';
import { NO_EVENT, type World } from '../world/world';
import { storageTables } from './storage-tables';

export const STORAGE_EVENTS = {
  stored: 'item.stored',
  dropped: 'item.dropped',
  moved: 'item.moved',
  spoiled: 'item.spoiled',
  rejected: 'storage.rejected',
} as const;

/** Unidades por objeto (índice de `itemIds` + 1) en la mochila; scratch de `roomIn`, sin `new` por llamada. */
const perItem = new Int32Array(256);

/**
 * Unidades de `itemSlot` que aún caben en `store` (en el suelo, sin límite). La mochila tiene ranuras: cada objeto
 * ocupa una por cada `stackSize` unidades (redondeando hacia arriba), y entre todos no pasan de `slots`.
 */
export function roomIn(s: Storage, store: Store, storeSlot: number, tile: number, itemSlot: number): number {
  if (store.role === 'ground') return Number.MAX_SAFE_INTEGER;
  if (store.role === 'placed') return Math.max(0, store.capacity - unitsIn(s, storeSlot, tile));
  perItem.fill(0);
  for (let i = 0; i < s.count; i++) {
    if (s.store[i] !== storeSlot || s.tile[i] !== tile) continue;
    const k = s.item[i] ?? 0;
    perItem[k] = (perItem[k] ?? 0) + (s.qty[i] ?? 0);
  }
  let others = 0;
  for (let k = 1; k < perItem.length; k++) {
    if (k !== itemSlot) others += Math.ceil((perItem[k] ?? 0) / store.stackSize);
  }
  return Math.max(0, (store.slots - others) * store.stackSize - (perItem[itemSlot] ?? 0));
}

/**
 * Mete hasta `qty` unidades en `storeId`: fusiona con la pila del mismo objeto, almacén, tile y origen
 * (frescura media ponderada) o abre una nueva. Devuelve cuántas cupieron (por capacidad o por maxStacks).
 */
export function putUnits(
  world: World,
  ctx: TickCtx,
  itemId: string,
  qty: number,
  storeId: string,
  tile: number,
  origin: number,
  freshness: number,
): number {
  const s = world.storage;
  const store = ctx.content.stores[storeId];
  if (store === undefined || qty <= 0) return 0;
  const itemSlot = slotOf(s.itemIds, itemId);
  const storeSlot = slotOf(s.storeIds, storeId);
  const n = Math.min(qty, roomIn(s, store, storeSlot, tile, itemSlot));
  if (n <= 0) return 0;
  for (let i = 0; i < s.count; i++) {
    if (s.item[i] !== itemSlot || s.store[i] !== storeSlot || s.tile[i] !== tile || s.origin[i] !== origin) continue;
    const have = s.qty[i] ?? 0;
    const add = Math.min(n, 0xffff - have);
    s.freshness[i] = ((s.freshness[i] ?? 0) * have + freshness * add) / (have + add);
    s.qty[i] = have + add;
    return add;
  }
  if (s.count >= s.capacity) return 0;
  const i = s.count++;
  const add = Math.min(n, 0xffff);
  s.item[i] = itemSlot;
  s.qty[i] = add;
  s.freshness[i] = freshness;
  s.store[i] = storeSlot;
  s.tile[i] = tile;
  s.origin[i] = origin;
  return add;
}

/** Saca hasta `qty` unidades, primero las menos frescas. Devuelve cuántas sacó. */
export function takeUnits(s: Storage, itemId: string, storeId: string, tile: number, qty: number): number {
  const itemSlot = s.itemIds.indexOf(itemId) + 1;
  const storeSlot = s.storeIds.indexOf(storeId) + 1;
  let left = qty;
  while (left > 0 && itemSlot !== 0 && storeSlot !== 0) {
    let oldest = -1;
    for (let i = 0; i < s.count; i++) {
      if (s.item[i] !== itemSlot || s.store[i] !== storeSlot || s.tile[i] !== tile) continue;
      if (oldest < 0 || (s.freshness[i] ?? 0) < (s.freshness[oldest] ?? 0)) oldest = i;
    }
    if (oldest < 0) break;
    const take = Math.min(left, s.qty[oldest] ?? 0);
    s.qty[oldest] = (s.qty[oldest] ?? 0) - take;
    if (s.qty[oldest] === 0) removeStack(s, oldest);
    left -= take;
  }
  return qty - left;
}

/**
 * Lo recién producido (cosecha, procesado) va a la mochila si `carry`; lo que no cabe, o todo si el
 * jugador no está, queda en el suelo de `tile`. `cause` es el evento que lo produjo. Sale con `freshness`
 * (una cosecha tardía, la que le quedaba en la planta).
 */
export function depositOutput(
  world: World,
  ctx: TickCtx,
  itemId: string,
  qty: number,
  tile: number,
  cause: number,
  carry = true,
  freshness = 1,
): void {
  const t = storageTables(ctx.content);
  const order = t.items.get(itemId)?.order ?? -1;
  const stored = carry ? putUnits(world, ctx, itemId, qty, t.carried, -1, cause, freshness) : 0;
  if (stored > 0) {
    ctx.emit({ type: STORAGE_EVENTS.stored, actors: [order, stored, t.storeOrder.indexOf(t.carried)], cause });
  }
  const rest = qty - stored;
  if (rest <= 0) return;
  const dropped = putUnits(world, ctx, itemId, rest, t.ground, tile, cause, freshness);
  if (dropped > 0) ctx.emit({ type: STORAGE_EVENTS.dropped, actors: [order, dropped, tile], cause });
}

/**
 * Herramienta de pruebas (`?backpack=` en devTools): mete `qty` unidades frescas de `itemId` en la mochila, fuera
 * del tick y sin evento. Devuelve cuántas cupieron; 0 si el objeto no existe en content.
 */
export function grantCarried(world: World, ctx: TickCtx, itemId: string, qty: number): number {
  if (ctx.content.items[itemId] === undefined) return 0;
  return putUnits(world, ctx, itemId, Math.floor(qty), storageTables(ctx.content).carried, NO_TILE, NO_EVENT, 1);
}
