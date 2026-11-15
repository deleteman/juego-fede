// Comando move: lleva unidades de un almacén a otro, primero las más viejas (menos frescas).
import type { Command } from '../core/commands';
import type { TickCtx } from '../tick';
import { NO_TILE, removeStack } from '../world/storage';
import type { World } from '../world/world';
import { putUnits, STORAGE_EVENTS } from './storage-ops';
import { storageTables } from './storage-tables';

/** Motivo de `storage.rejected` (actors[0]). */
export const STORAGE_REJECT = {
  unknownStore: 0,
  outOfReach: 1,
  notAccepted: 2,
  full: 3,
  notEnough: 4,
  unknownItem: 5,
} as const;

type MoveCommand = Extract<Command, { type: 'move' }>;
type PickupCommand = Extract<Command, { type: 'pickup' }>;

export function applyMove(world: World, ctx: TickCtx, cmd: MoveCommand): void {
  const reject = (reason: number): void => {
    ctx.emit({ type: STORAGE_EVENTS.rejected, actors: [reason], cause: null });
  };
  const from = ctx.content.stores[cmd.from];
  const to = ctx.content.stores[cmd.to];
  if (from === undefined || to === undefined || cmd.from === cmd.to) return reject(STORAGE_REJECT.unknownStore);
  const t = storageTables(ctx.content);
  const item = t.items.get(cmd.item);
  if (item === undefined) return reject(STORAGE_REJECT.unknownItem);
  if (!to.accepts.includes(item.kind as (typeof to.accepts)[number])) return reject(STORAGE_REJECT.notAccepted);

  // Alcance: el suelo pide estar junto al tile; un almacén fijo, junto a su posición; la mochila, siempre.
  const f = world.farm;
  const tile =
    Number.isInteger(cmd.x) && cmd.x >= 0 && cmd.x < f.width && cmd.y >= 0 && cmd.y < f.height
      ? cmd.y * f.width + cmd.x
      : NO_TILE;
  const p = world.player;
  const reach = ctx.content.farm.reach;
  for (const store of [from, to]) {
    const at = store.role === 'placed' ? store.position : store.role === 'ground' ? [cmd.x, cmd.y] : null;
    if (at === null) continue;
    if (store.role === 'ground' && tile === NO_TILE) return reject(STORAGE_REJECT.outOfReach);
    if (Math.hypot(p.x - (at[0] ?? 0), p.y - (at[1] ?? 0)) > reach) return reject(STORAGE_REJECT.outOfReach);
  }

  const s = world.storage;
  const itemSlot = s.itemIds.indexOf(cmd.item) + 1;
  const fromSlot = s.storeIds.indexOf(cmd.from) + 1;
  const fromTile = from.role === 'ground' ? tile : NO_TILE;
  const toTile = to.role === 'ground' ? tile : NO_TILE;
  let available = 0;
  for (let i = 0; i < s.count; i++) {
    if (s.item[i] === itemSlot && s.store[i] === fromSlot && s.tile[i] === fromTile) available += s.qty[i] ?? 0;
  }
  const want = Math.floor(cmd.qty);
  if (itemSlot === 0 || fromSlot === 0 || want <= 0 || available < want) return reject(STORAGE_REJECT.notEnough);

  let left = want;
  while (left > 0) {
    // La pila menos fresca de origen; se busca cada vez porque removeStack reordena.
    let oldest = -1;
    for (let i = 0; i < s.count; i++) {
      if (s.item[i] !== itemSlot || s.store[i] !== fromSlot || s.tile[i] !== fromTile) continue;
      if (oldest < 0 || (s.freshness[i] ?? 0) < (s.freshness[oldest] ?? 0)) oldest = i;
    }
    if (oldest < 0) break;
    const take = Math.min(left, s.qty[oldest] ?? 0);
    const placed = putUnits(
      world,
      ctx,
      cmd.item,
      take,
      cmd.to,
      toTile,
      s.origin[oldest] ?? 0,
      s.freshness[oldest] ?? 0,
    );
    if (placed === 0) break;
    s.qty[oldest] = (s.qty[oldest] ?? 0) - placed;
    if (s.qty[oldest] === 0) removeStack(s, oldest);
    left -= placed;
  }
  const moved = want - left;
  if (moved === 0) return reject(STORAGE_REJECT.full);
  ctx.emit({
    type: STORAGE_EVENTS.moved,
    actors: [item.order, moved, t.storeOrder.indexOf(cmd.from), t.storeOrder.indexOf(cmd.to)],
    cause: null,
  });
}

/** Recoger: mueve cada objeto del suelo de (x, y) a la mochila con `move`; para al primer rechazo (lleno, lejos). */
export function applyPickup(world: World, ctx: TickCtx, cmd: PickupCommand): void {
  const s = world.storage;
  const f = world.farm;
  const t = storageTables(ctx.content);
  const ground = s.storeIds.indexOf(t.ground) + 1;
  const inside = Number.isInteger(cmd.x) && cmd.x >= 0 && cmd.x < f.width && cmd.y >= 0 && cmd.y < f.height;
  const tile = inside ? cmd.y * f.width + cmd.x : NO_TILE;
  // Objeto a objeto por slot creciente: sin listas intermedias.
  let prev = 0;
  for (;;) {
    let next = 0;
    let units = 0;
    for (let i = 0; i < s.count; i++) {
      const item = s.item[i] ?? 0;
      if (s.store[i] !== ground || s.tile[i] !== tile || item <= prev) continue;
      if (next === 0 || item < next) {
        next = item;
        units = 0;
      }
      if (item === next) units += s.qty[i] ?? 0;
    }
    if (next === 0 || ground === 0 || tile === NO_TILE) {
      if (prev === 0) ctx.emit({ type: STORAGE_EVENTS.rejected, actors: [STORAGE_REJECT.notEnough], cause: null });
      return;
    }
    applyMove(world, ctx, {
      type: 'move',
      from: t.ground,
      to: t.carried,
      item: s.itemIds[next - 1] ?? '',
      qty: units,
      x: cmd.x,
      y: cmd.y,
    });
    // applyMove siempre emite: moved o rejected.
    if (ctx.events[ctx.events.length - 1]?.type === STORAGE_EVENTS.rejected) return;
    prev = next;
  }
}
