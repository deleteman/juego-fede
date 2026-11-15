// Caducidad: una pasada por hora sobre las pilas; la humedad depende del almacén, de la lluvia y del suelo.
// Toca: weather (la lluvia moja la mochila y el suelo), farm (humedad del tile de una pila en el suelo).
import { ticksPerHour } from '../core/calendar';
import type { TickCtx } from '../tick';
import { removeStack } from '../world/storage';
import type { World } from '../world/world';
import { STORAGE_EVENTS } from './storage-ops';
import { shelfLifeDays, storageTables } from './storage-tables';

export function updateStorage(world: World, ctx: TickCtx): void {
  const tpd = ctx.content.config.ticksPerDay;
  const hoursPerDay = tpd / ticksPerHour(tpd);
  if (world.tick % ticksPerHour(tpd) !== 0) return;
  const s = world.storage;
  if (s.count === 0) return;
  const t = storageTables(ctx.content);
  const cfg = ctx.content.storage;
  const ambient = world.weather.precip !== 0 ? cfg.ambientRain : cfg.ambientDry;

  // Hacia atrás: removeStack trae la última pila al hueco, que ya se procesó en esta pasada.
  for (let i = s.count - 1; i >= 0; i--) {
    const store = ctx.content.stores[s.storeIds[(s.store[i] ?? 0) - 1] ?? ''];
    const itemId = s.itemIds[(s.item[i] ?? 0) - 1] ?? '';
    const item = t.items.get(itemId);
    if (store === undefined || item === undefined || !item.perishable) continue; // retirado de content o no caduca
    const tile = s.tile[i] ?? -1;
    const h =
      store.role === 'carried'
        ? ambient
        : store.role === 'placed'
          ? store.humidity
          : Math.max(ambient, world.farm.moisture[tile] ?? 0);
    const fresh = (s.freshness[i] ?? 0) - 1 / (shelfLifeDays(item, h) * hoursPerDay);
    if (fresh > 0) {
      s.freshness[i] = fresh;
      continue;
    }
    ctx.emit({
      type: STORAGE_EVENTS.spoiled,
      actors: [item.order, s.qty[i] ?? 0, t.storeOrder.indexOf(store.id), tile],
      cause: s.origin[i] ?? null,
    });
    removeStack(s, i);
  }
}
