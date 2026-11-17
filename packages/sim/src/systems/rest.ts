// Refugiarse: dormir de noche hasta el amanecer. El host avanza a ráfagas mientras `sleeping` (sin snapshots).
// Toca: weather (hora del amanecer y atardecer), movement (dormido no se mueve), las heridas (se curan
// noche a noche, grab.ts) y, más adelante, la noche fuera.
import { isNightAt, tickOfHour } from '../core/calendar';
import type { TickCtx } from '../tick';
import type { World } from '../world/world';
import { healOvernight, isGrabbed } from './grab';

export const REST_EVENTS = { slept: 'player.slept', woke: 'player.woke', rejected: 'rest.rejected' } as const;
/** actors[0] de `rest.rejected`. */
export const REST_REJECT = { day: 0, grabbed: 1 } as const;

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
  world.player.sleeping = 1;
  world.player.intentX = 0;
  world.player.intentY = 0;
  ctx.emit({ type: REST_EVENTS.slept, actors: [], cause: null });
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
