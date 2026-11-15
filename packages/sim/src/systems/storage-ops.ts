// Operaciones sobre pilas que usan la cosecha y el comando move: meter, fusionar y sacar unidades.
import type { Store } from '@barbecho/content';
import type { TickCtx } from '../tick';
import { slotOf, unitsIn, type Storage } from '../world/storage';
import type { World } from '../world/world';
import { storageTables } from './storage-tables';

export const STORAGE_EVENTS = {
  stored: 'item.stored',
  dropped: 'item.dropped',
  moved: 'item.moved',
  spoiled: 'item.spoiled',
  rejected: 'storage.rejected',
} as const;

/** Unidades que aún caben en `store` (en el suelo, sin límite). */
export function roomIn(s: Storage, store: Store, storeSlot: number, tile: number): number {
  if (store.role === 'ground') return Number.MAX_SAFE_INTEGER;
  return Math.max(0, store.capacity - unitsIn(s, storeSlot, tile));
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
  const n = Math.min(qty, roomIn(s, store, storeSlot, tile));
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

/** La cosecha va a la mochila; lo que no cabe queda en el suelo del tile cosechado. */
export function depositHarvest(
  world: World,
  ctx: TickCtx,
  itemId: string,
  qty: number,
  tile: number,
  harvest: number,
): void {
  const t = storageTables(ctx.content);
  const order = t.items.get(itemId)?.order ?? -1;
  const stored = putUnits(world, ctx, itemId, qty, t.carried, -1, harvest, 1);
  if (stored > 0) {
    ctx.emit({ type: STORAGE_EVENTS.stored, actors: [order, stored, t.storeOrder.indexOf(t.carried)], cause: harvest });
  }
  const rest = qty - stored;
  if (rest <= 0) return;
  const dropped = putUnits(world, ctx, itemId, rest, t.ground, tile, harvest, 1);
  if (dropped > 0) ctx.emit({ type: STORAGE_EVENTS.dropped, actors: [order, dropped, tile], cause: harvest });
}
