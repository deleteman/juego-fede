// Comercio placeholder: el vendedor fijo compra a precio constante (baseValue × priceFactor).
// Toca: storage (saca de la mochila), player (monedas, alcance). La economía real llega en otro hito.
import type { Command } from '../core/commands';
import type { TickCtx } from '../tick';
import { NO_TILE, unitsOf } from '../world/storage';
import type { World } from '../world/world';
import { takeUnits } from './storage-ops';
import { storageTables } from './storage-tables';

export const COMMERCE_EVENTS = { sold: 'item.sold', rejected: 'commerce.rejected' } as const;

/** Motivo de `commerce.rejected` (actors[0]). */
export const COMMERCE_REJECT = { unknownVendor: 0, outOfReach: 1, notBought: 2, notEnough: 3 } as const;

type SellCommand = Extract<Command, { type: 'sell' }>;

export function applySell(world: World, ctx: TickCtx, cmd: SellCommand): void {
  const reject = (reason: number): void => {
    ctx.emit({ type: COMMERCE_EVENTS.rejected, actors: [reason], cause: null });
  };
  const vendor = ctx.content.vendors[cmd.vendor];
  if (vendor === undefined) return reject(COMMERCE_REJECT.unknownVendor);
  const [x, y] = vendor.position;
  if (Math.hypot(world.player.x - x, world.player.y - y) > ctx.content.farm.reach) {
    return reject(COMMERCE_REJECT.outOfReach);
  }
  const t = storageTables(ctx.content);
  const item = ctx.content.items[cmd.item];
  if (item === undefined || !vendor.buys.includes(item.kind)) return reject(COMMERCE_REJECT.notBought);
  const qty = Math.floor(cmd.qty);
  if (qty <= 0 || unitsOf(world.storage, cmd.item, t.carried, NO_TILE) < qty) return reject(COMMERCE_REJECT.notEnough);
  takeUnits(world.storage, cmd.item, t.carried, NO_TILE, qty);
  const coins = Math.round(item.baseValue * vendor.priceFactor * qty);
  world.player.coins += coins;
  const vendorOrder = Object.keys(ctx.content.vendors).sort().indexOf(vendor.id);
  ctx.emit({
    type: COMMERCE_EVENTS.sold,
    actors: [t.items.get(cmd.item)?.order ?? -1, qty, coins, vendorOrder],
    cause: null,
  });
}
