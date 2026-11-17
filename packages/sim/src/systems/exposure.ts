// Exposición del jugador: medidor de 0 a 1 que sube al respirar esporas (mycelium → fields), con cada agarrón
// y cada mordisco (grab.ts), y baja durmiendo (rest). La Crónica avisa cada vez que cruza un escalón de
// `body.exposure.markStep`. Los umbrales (tos, fiebre, el giro) llegarán con la medicina.
import type { TickCtx } from '../tick';
import type { World } from '../world/world';
import { sporesAt } from './fields-query';

export const EXPOSURE_EVENTS = {
  /** actors: [escalón alcanzado (exposición / markStep), fuente (EXPOSURE_SOURCE)]; cause: el agarrón o el mordisco, o null (esporas). */
  rose: 'exposure.rose',
  /** actors: [escalón alcanzado]; cause: null (el descanso). */
  fell: 'exposure.fell',
} as const;

export const EXPOSURE_SOURCE = { spores: 0, grab: 1, bite: 2 } as const;

const mark = (value: number, step: number): number => Math.floor(value / step + 1e-9);

/** Sube la exposición `amount` (sin pasar de 1) y avisa si cruza un escalón. */
export function raiseExposure(world: World, ctx: TickCtx, amount: number, source: number, cause: number | null): void {
  const p = world.player;
  const step = ctx.content.body.exposure.markStep;
  const before = mark(p.exposure, step);
  p.exposure = Math.min(1, p.exposure + amount);
  const after = mark(p.exposure, step);
  if (after > before) ctx.emit({ type: EXPOSURE_EVENTS.rose, actors: [after, source], cause });
}

export function updateExposure(world: World, ctx: TickCtx): void {
  const p = world.player;
  const e = ctx.content.body.exposure;
  const perHour = ctx.content.config.ticksPerDay / 24;
  if (p.sleeping === 1) {
    if (p.exposure <= 0) return;
    const before = mark(p.exposure, e.markStep);
    p.exposure = Math.max(0, p.exposure - e.restPerHour / perHour);
    const after = mark(p.exposure, e.markStep);
    if (after < before) ctx.emit({ type: EXPOSURE_EVENTS.fell, actors: [after], cause: null });
    return;
  }
  const spores = sporesAt(world.fields, p.x, p.y);
  if (spores <= e.sporeMin || p.exposure >= 1) return;
  raiseExposure(world, ctx, ((spores - e.sporeMin) * e.perSporeHour) / perHour, EXPOSURE_SOURCE.spores, null);
}
