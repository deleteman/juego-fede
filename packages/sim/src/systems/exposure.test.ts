import { describe, expect, it } from 'vitest';
import { runTicks, TEST_CONTENT, worldWith } from '../../tests/builders';
import { hashWorld } from '../core/hash';
import { createCtx, tick, type TickCtx } from '../tick';
import { cellOf } from '../world/fields';
import type { World } from '../world/world';
import { EXPOSURE_EVENTS, EXPOSURE_SOURCE, raiseExposure, updateExposure } from './exposure';

const GOLDEN_EXPOSURE = 2130652915;
const E = TEST_CONTENT.body.exposure;
const PER_HOUR = TEST_CONTENT.config.ticksPerDay / 24;

function setup(spores = 0): { world: World; ctx: TickCtx } {
  const world = worldWith({ player: { x: 10, y: 10 } });
  world.fields.spores[cellOf(world.fields, 10, 10)] = spores;
  return { world, ctx: createCtx(world, TEST_CONTENT) };
}

describe('exposure', () => {
  it('sube según las esporas por encima del mínimo cuando el jugador las respira', () => {
    const { world, ctx } = setup(E.sporeMin + 10);
    tick(world, ctx, [updateExposure]);
    expect(world.player.exposure).toBeCloseTo((10 * E.perSporeHour) / PER_HOUR);
  });

  it('no sube cuando las esporas no llegan al mínimo', () => {
    const { world, ctx } = setup(E.sporeMin);
    tick(world, ctx, [updateExposure]);
    expect(world.player.exposure).toBe(0);
  });

  it('avisa una vez por escalón cruzado y nunca pasa de 1', () => {
    const { world, ctx } = setup();
    raiseExposure(world, ctx, E.markStep * 0.5, EXPOSURE_SOURCE.grab, null);
    expect(ctx.events).toHaveLength(0);
    raiseExposure(world, ctx, E.markStep * 0.6, EXPOSURE_SOURCE.grab, 4);
    expect(ctx.events[0]).toMatchObject({ type: EXPOSURE_EVENTS.rose, actors: [1, EXPOSURE_SOURCE.grab], cause: 4 });
    raiseExposure(world, ctx, 5, EXPOSURE_SOURCE.bite, null);
    expect(world.player.exposure).toBe(1);
  });

  it('baja durmiendo y avisa al bajar de escalón', () => {
    const { world, ctx } = setup(E.sporeMin + 50); // dormido no respira esporas
    world.player.sleeping = 1;
    world.player.exposure = E.markStep + 1e-6;
    tick(world, ctx, [updateExposure]);
    expect(world.player.exposure).toBeCloseTo(E.markStep - E.restPerHour / PER_HOUR);
    expect(ctx.events[0]).toMatchObject({ type: EXPOSURE_EVENTS.fell, actors: [0] });
  });

  it('da el mismo hash cuando el seed es 7 y pasan 1.000 ticks', () => {
    const once = (): number => {
      const world = worldWith({ seed: 7, player: { x: 20, y: 20 } });
      world.fields.spores.fill(E.sporeMin + 3);
      return hashWorld(runTicks(world, 1000));
    };
    expect(once()).toBe(once());
    expect(once()).toBe(GOLDEN_EXPOSURE);
  });
});
