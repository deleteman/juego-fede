// Charcos: la lluvia que el suelo saturado no bebe queda encima (el balance de agua por tile vive en farm.ts).
// Aquí, el episodio que cuenta la Crónica y el chapoteo al pisarlos.
// Toca: weather (la lluvia es la causa), farm (ahogan cultivos), mycelium (empapan), fields (el chapoteo suena).
import type { TickCtx } from '../tick';
import { emitSound } from '../world/fields';
import { NO_EVENT, type World } from '../world/world';

export const PUDDLE_EVENTS = { formed: 'puddle.formed', dried: 'puddle.dried' } as const;

/** Charcos nuevos de esta hora por suelo (índice en soilOrder); farm.ts los suma tile a tile y los pone a 0. */
export const soilCounts = new Uint32Array(256);

/**
 * Un episodio de charcos va del primer charco al último que se seca: `puddle.formed` al empezar (causa: la lluvia;
 * actores: casillas encharcadas y el suelo donde más) y `puddle.dried` al acabar (actores: las que llegó a cubrir).
 */
export function puddleEpisode(world: World, ctx: TickCtx, formed: number, puddles: number): void {
  const f = world.farm;
  if (formed > 0 && f.puddlePeak === 0) {
    let soil = 0;
    for (let s = 1; s < soilCounts.length; s++) if ((soilCounts[s] ?? 0) > (soilCounts[soil] ?? 0)) soil = s;
    const rain = world.weather.rainEvent;
    f.puddleEvent = ctx.emit({
      type: PUDDLE_EVENTS.formed,
      actors: [formed, soil],
      cause: rain === NO_EVENT ? null : rain,
    });
  }
  if (puddles > f.puddlePeak) f.puddlePeak = puddles;
  if (puddles === 0 && f.puddlePeak > 0) {
    ctx.emit({ type: PUDDLE_EVENTS.dried, actors: [f.puddlePeak], cause: f.puddleEvent });
    f.puddlePeak = 0;
    f.puddleEvent = NO_EVENT;
  }
}

/** Si el tile (tx, ty) es un charco, un pulso de sonido en su centro con el episodio de charcos como causa. */
export function splashAt(world: World, ctx: TickCtx, tx: number, ty: number): void {
  const f = world.farm;
  if (tx < 0 || ty < 0 || tx >= f.width || ty >= f.height) return;
  const { minDepth, splash } = ctx.content.farm.puddle;
  if (!((f.puddle[ty * f.width + tx] ?? 0) >= minDepth)) return;
  emitSound(world.fields, ctx.content.fields.sound, tx + 0.5, ty + 0.5, splash, f.puddleEvent);
}
