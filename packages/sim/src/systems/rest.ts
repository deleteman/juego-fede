// Refugiarse: dormir de noche hasta el amanecer, junto a la puerta de un solar con `shelter` (ADR 0004).
// El host avanza a ráfagas mientras `sleeping` (sin snapshots).
// Toca: weather (hora del amanecer y atardecer), movement (dormido no se mueve), las heridas (se curan
// noche a noche, grab.ts), sites (sin terminar es refugio pobre) y, más adelante, la noche fuera.
import { isNightAt, tickOfHour } from '../core/calendar';
import type { TickCtx } from '../tick';
import type { World } from '../world/world';
import { isBuilt, NO_SITE, siteDef } from '../world/sites';
import { healOvernight, isGrabbed } from './grab';

export const REST_EVENTS = { slept: 'player.slept', woke: 'player.woke', rejected: 'rest.rejected' } as const;
/** actors[0] de `rest.rejected`. */
export const REST_REJECT = { day: 0, grabbed: 1, noShelter: 2 } as const;

/** Solar con refugio cuya puerta queda al alcance del jugador (farm.reach), o NO_SITE. */
export function shelterNear(world: World, ctx: TickCtx): number {
  const p = world.player;
  const { siteOrder, farm } = ctx.content;
  for (let k = 0; k < siteOrder.length; k++) {
    const d = siteDef(ctx.content, k);
    if (d?.shelter !== true) continue;
    if (Math.hypot(p.x - d.door[0], p.y - d.door[1]) <= farm.reach) return k;
  }
  return NO_SITE;
}

/** De noche = desde el atardecer hasta el amanecer. */
export function isNight(tick: number, ctx: TickCtx): boolean {
  return isNightAt(tick, ctx.content.config);
}

export function applySleep(world: World, ctx: TickCtx): void {
  if (world.player.sleeping === 1) return;
  if (isGrabbed(world.player)) {
    ctx.emit({ type: REST_EVENTS.rejected, actors: [REST_REJECT.grabbed], cause: null });
    return;
  }
  if (!isNight(world.tick, ctx)) {
    ctx.emit({ type: REST_EVENTS.rejected, actors: [REST_REJECT.day], cause: null });
    return;
  }
  const k = shelterNear(world, ctx);
  const def = siteDef(ctx.content, k);
  if (def === undefined) {
    ctx.emit({ type: REST_EVENTS.rejected, actors: [REST_REJECT.noShelter], cause: null });
    return;
  }
  world.player.sleeping = 1;
  world.player.intentX = 0;
  world.player.intentY = 0;
  // actors[1] = 1: refugio pobre (el solar no está en pie). Aún sin coste: nada que el jugador note lo cobra.
  const poor = isBuilt(def, world.sites.stage[k] ?? 0) ? 0 : 1;
  ctx.emit({ type: REST_EVENTS.slept, actors: [k, poor], cause: null });
}

/** Despierta en el tick del amanecer (weather ya emitió day.dawn en este tick). */
export function updateRest(world: World, ctx: TickCtx): void {
  if (world.player.sleeping !== 1) return;
  const { ticksPerDay, dawnHour } = ctx.content.config;
  if (world.tick % ticksPerDay !== tickOfHour(dawnHour, ticksPerDay)) return;
  world.player.sleeping = 0;
  const woke = ctx.emit({ type: REST_EVENTS.woke, actors: [], cause: null });
  healOvernight(world, ctx, woke);
}
