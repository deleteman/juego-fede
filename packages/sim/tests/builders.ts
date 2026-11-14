// Builders de estado mínimo para tests de la sim.
import { createCtx, tick, type System } from '../src/tick';
import { createWorld, type World } from '../src/world/world';

export type WorldSpec = { seed?: number; tick?: number };

export function worldWith(spec: WorldSpec = {}): World {
  const world = createWorld(spec.seed ?? 7);
  world.tick = spec.tick ?? 0;
  return world;
}

/** Sistema de prueba: tira de su secuencia cada tick y emite eventos encadenados por causa. */
export const probeSystem: System = (_world, ctx) => {
  const roll = ctx.rng.for('probe').nextU32();
  if (roll % 10 === 0) {
    const last = ctx.events[ctx.events.length - 1];
    ctx.emit({ type: 'probe.hit', actors: [roll % 100], cause: last?.id ?? null });
  }
};

/** Avanza `ticks` ticks sobre `world` (o uno nuevo con `seed`) con los sistemas dados. */
export function runTicks(
  seedOrWorld: number | World,
  ticks: number,
  systems: readonly System[] = [probeSystem],
): World {
  const world = typeof seedOrWorld === 'number' ? worldWith({ seed: seedOrWorld }) : seedOrWorld;
  const ctx = createCtx(world, {});
  for (let i = 0; i < ticks; i++) tick(world, ctx, systems);
  return world;
}
